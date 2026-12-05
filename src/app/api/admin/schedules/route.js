import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { initDatabase } from "@/lib/init-db";
import { requireStaff } from "@/lib/session";

// Helper to format minutes to HH:MM:SS
function addMinutesToTime(timeStr, minutesToAdd) {
  const [h, m] = timeStr.split(":").map(Number);
  const totalMinutes = h * 60 + m + minutesToAdd;
  const newH = Math.floor(totalMinutes / 60) % 24;
  const newM = totalMinutes % 60;
  return `${String(newH).padStart(2, "0")}:${String(newM).padStart(2, "0")}:00`;
}

// GET /api/admin/schedules
export async function GET(request) {
  try {
    const auth = await requireStaff(request);
    if (auth.error) return auth.error;

    const { searchParams } = new URL(request.url);
    const date = searchParams.get("date");
    const studioId = searchParams.get("studioId");

    let sql = `
      SELECT 
        s.id,
        s.movie_id,
        s.studio_id,
        TO_CHAR(s.show_date, 'YYYY-MM-DD') AS show_date,
        s.start_time,
        s.end_time,
        s.base_price,
        s.status,
        m.title AS movie_title,
        m.duration_minutes,
        m.age_rating,
        m.genre,
        m.poster_src,
        st.name AS studio_name,
        st.studio_type
      FROM schedules s
      JOIN movies m ON s.movie_id = m.id
      JOIN studios st ON s.studio_id = st.id
      WHERE 1=1
    `;
    const params = [];

    if (auth.user.role !== "ADMIN") {
      params.push(Number(auth.user.cinemaId || 0));
      sql += ` AND st.cinema_id = $${params.length}`;
    }

    if (date) {
      params.push(date);
      sql += ` AND s.show_date = $${params.length}`;
    }

    if (studioId) {
      params.push(studioId);
      sql += ` AND s.studio_id = $${params.length}`;
    }

    sql += ` ORDER BY s.show_date ASC, s.start_time ASC`;

    const res = await query(sql, params);
    return NextResponse.json({ success: true, schedules: res.rows });
  } catch (error) {
    console.error("GET schedules error:", error.message);
    return NextResponse.json(
      { success: false, error: "Gagal memuat jadwal: " + error.message },
      { status: 500 }
    );
  }
}

// Helper to add days to YYYY-MM-DD
function addDaysToDateStr(dateStr, days) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().split("T")[0];
}

// POST /api/admin/schedules (with Collision Detection, Repeat Days & Copy Week)
export async function POST(request) {
  try {
    const auth = await requireStaff(request, ["ADMIN", "PETUGAS_BIOSKOP", "OFFICER"]);
    if (auth.error) return auth.error;

    const body = await request.json();
    const operatorName = auth.user.name || "Cinema Administrator";

    try {
      await initDatabase();
    } catch {
      // Continue
    }

    // ACTION: COPY_DAY -> Copy entire day's schedules for selected studios to next N days
    if (body.action === "COPY_DAY") {
      const { sourceDate, targetDays = 7, studioIds = [] } = body;
      if (!sourceDate || !Array.isArray(studioIds) || studioIds.length === 0) {
        return NextResponse.json(
          { success: false, error: "Tanggal sumber dan studio wajib diisi." },
          { status: 400 }
        );
      }

      const cleanStudioIds = studioIds.map(Number).filter((n) => Number.isFinite(n) && n > 0);
      if (auth.user.role !== "ADMIN") {
        const ownerCheck = await query(
          "SELECT COUNT(*)::int AS mismatch FROM studios WHERE id = ANY($1::int[]) AND cinema_id != $2",
          [cleanStudioIds, Number(auth.user.cinemaId)]
        );
        if (ownerCheck.rows[0].mismatch > 0) {
          return NextResponse.json({ success: false, error: "Akses studio cabang lain ditolak." }, { status: 403 });
        }
      }

      const sourceRes = await query(
        `SELECT movie_id, studio_id, start_time, end_time, base_price
         FROM schedules
         WHERE show_date = $1 AND studio_id = ANY($2::int[])`,
        [sourceDate, studioIds.map(Number)]
      );

      if (sourceRes.rows.length === 0) {
        return NextResponse.json(
          { success: false, error: "Tidak ada jadwal di tanggal sumber untuk disalin." },
          { status: 400 }
        );
      }

      let createdCount = 0;
      let skippedCount = 0;
      const daysToCopy = Math.max(2, Math.min(30, Number(targetDays) || 7));

      for (let d = 1; d < daysToCopy; d++) {
        const targetDate = addDaysToDateStr(sourceDate, d);
        for (const s of sourceRes.rows) {
          const conflictRes = await query(
            `SELECT id FROM schedules
             WHERE studio_id = $1 AND show_date = $2
               AND start_time < $3::time AND end_time > $4::time
             LIMIT 1`,
            [s.studio_id, targetDate, s.end_time, s.start_time]
          );

          if (conflictRes.rows.length > 0) {
            skippedCount++;
            continue;
          }

          await query(
            `INSERT INTO schedules (movie_id, studio_id, show_date, start_time, end_time, base_price, status)
             VALUES ($1, $2, $3, $4, $5, $6, 'OPEN')`,
            [s.movie_id, s.studio_id, targetDate, s.start_time, s.end_time, s.base_price]
          );
          createdCount++;
        }
      }

      await query(
        `INSERT INTO audit_logs (table_name, record_id, action_type, old_values, new_values, changed_by)
         VALUES ('schedules', 0, 'COPY_WEEK', '{}'::jsonb, $1::jsonb, $2)`,
        [JSON.stringify({ sourceDate, daysToCopy, createdCount, skippedCount }), operatorName]
      );

      return NextResponse.json({ success: true, createdCount, skippedCount });
    }

    const { movieId, studioId, showDate, startTime, basePrice, repeatDays = 1 } = body;

    if (!movieId || !studioId || !showDate || !startTime) {
      return NextResponse.json(
        { success: false, error: "Data film, studio, tanggal, dan jam mulai wajib diisi." },
        { status: 400 }
      );
    }

    if (auth.user.role !== "ADMIN") {
      const studioOwnerRes = await query("SELECT cinema_id FROM studios WHERE id = $1", [Number(studioId)]);
      if (studioOwnerRes.rows.length === 0 || Number(studioOwnerRes.rows[0].cinema_id) !== Number(auth.user.cinemaId)) {
        return NextResponse.json({ success: false, error: "Akses studio cabang lain ditolak." }, { status: 403 });
      }
    }

    // 1. Fetch movie details for duration calculation
    const movieRes = await query(
      "SELECT id, title, duration_minutes FROM movies WHERE id = $1",
      [movieId]
    );

    if (movieRes.rows.length === 0) {
      return NextResponse.json(
        { success: false, error: "Film tidak ditemukan." },
        { status: 404 }
      );
    }

    const movie = movieRes.rows[0];
    const duration = movie.duration_minutes || 120;
    const formattedStartTime = startTime.length === 5 ? `${startTime}:00` : startTime;
    const formattedEndTime = body.endTime
      ? (body.endTime.length === 5 ? `${body.endTime}:00` : body.endTime)
      : addMinutesToTime(formattedStartTime, duration + 15);
    const price = basePrice || 45000;
    const totalDays = Math.max(1, Math.min(30, Number(repeatDays) || 1));

    // Single day mode: strict conflict check & 409 error
    if (totalDays === 1) {
      const conflictRes = await query(
        `SELECT s.id, s.start_time, s.end_time, m.title AS movie_title, st.name AS studio_name
         FROM schedules s
         JOIN movies m ON s.movie_id = m.id
         JOIN studios st ON s.studio_id = st.id
         WHERE s.studio_id = $1 AND s.show_date = $2
           AND s.start_time < $3::time AND s.end_time > $4::time
         LIMIT 1`,
        [studioId, showDate, formattedEndTime, formattedStartTime]
      );

      if (conflictRes.rows.length > 0) {
        const conflict = conflictRes.rows[0];
        const confStart = String(conflict.start_time).slice(0, 5);
        const confEnd = String(conflict.end_time).slice(0, 5);

        return NextResponse.json(
          {
            success: false,
            conflict: true,
            error: `Tabrakan jadwal terdeteksi di ${conflict.studio_name}: sudah ada film "${conflict.movie_title}" pada jam ${confStart} - ${confEnd}. Pilih jam lain.`,
            conflictingSchedule: conflict,
          },
          { status: 409 }
        );
      }
    }

    // Insert for 1 or N consecutive days
    const createdSchedules = [];
    let skippedCount = 0;

    for (let d = 0; d < totalDays; d++) {
      const targetDate = addDaysToDateStr(showDate, d);
      if (totalDays > 1) {
        const conflictRes = await query(
          `SELECT id FROM schedules
           WHERE studio_id = $1 AND show_date = $2
             AND start_time < $3::time AND end_time > $4::time
           LIMIT 1`,
          [studioId, targetDate, formattedEndTime, formattedStartTime]
        );
        if (conflictRes.rows.length > 0) {
          skippedCount++;
          continue;
        }
      }

      const insertRes = await query(
        `INSERT INTO schedules (movie_id, studio_id, show_date, start_time, end_time, base_price, status)
         VALUES ($1, $2, $3, $4, $5, $6, 'OPEN')
         RETURNING id, movie_id, studio_id, TO_CHAR(show_date, 'YYYY-MM-DD') AS show_date, start_time, end_time, base_price, status`,
        [movieId, studioId, targetDate, formattedStartTime, formattedEndTime, price]
      );
      createdSchedules.push(insertRes.rows[0]);
    }

    if (createdSchedules.length === 0) {
      return NextResponse.json(
        { success: false, error: "Semua tanggal yang dipilih bertabrakan dengan jadwal yang sudah ada." },
        { status: 409 }
      );
    }

    const newSchedule = createdSchedules[0];

    // 4. Log to audit_logs
    await query(
      `INSERT INTO audit_logs (table_name, record_id, action_type, old_values, new_values, changed_by)
       VALUES ($1, $2, 'SCHEDULE_CREATED', '{}'::jsonb, $3, $4)`,
      [
        "schedules",
        newSchedule.id,
        JSON.stringify({
          movie_title: movie.title,
          studio_id: studioId,
          show_date: showDate,
          start_time: formattedStartTime,
          end_time: formattedEndTime,
          base_price: price,
          repeat_days: totalDays,
          created_count: createdSchedules.length,
        }),
        operatorName || "Cinema Administrator",
      ]
    );

    return NextResponse.json(
      {
        success: true,
        message: `Jadwal penayangan "${movie.title}" berhasil ditambahkan (${createdSchedules.length} hari).`,
        schedule: newSchedule,
        createdCount: createdSchedules.length,
        skippedCount,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST schedule error:", error.message);
    return NextResponse.json(
      { success: false, error: "Gagal menambahkan jadwal: " + error.message },
      { status: 500 }
    );
  }
}

// DELETE /api/admin/schedules
export async function DELETE(request) {
  try {
    const auth = await requireStaff(request, ["ADMIN", "PETUGAS_BIOSKOP", "OFFICER"]);
    if (auth.error) return auth.error;

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    const operatorName = auth.user.name || "Cinema Administrator";

    if (!id) {
      return NextResponse.json({ success: false, error: "ID jadwal wajib diberikan." }, { status: 400 });
    }

    if (auth.user.role !== "ADMIN") {
      const ownerRes = await query(
        "SELECT st.cinema_id FROM schedules s JOIN studios st ON s.studio_id = st.id WHERE s.id = $1",
        [id]
      );
      if (ownerRes.rows.length === 0) {
        return NextResponse.json({ success: false, error: "Jadwal tidak ditemukan." }, { status: 404 });
      }
      if (Number(ownerRes.rows[0].cinema_id) !== Number(auth.user.cinemaId)) {
        return NextResponse.json({ success: false, error: "Akses cabang ditolak." }, { status: 403 });
      }
    }

    // Check if schedule has bookings
    const bookingsCheck = await query("SELECT COUNT(*) FROM bookings WHERE schedule_id = $1", [id]);
    if (parseInt(bookingsCheck.rows[0].count, 10) > 0) {
      // Mark as closed instead of hard delete
      await query("UPDATE schedules SET status = 'CLOSED' WHERE id = $1", [id]);
      return NextResponse.json({
        success: true,
        message: "Jadwal memiliki pemesanan aktif, status diubah menjadi CLOSED.",
      });
    }

    // Safe to delete
    await query("DELETE FROM schedules WHERE id = $1", [id]);

    await query(
      `INSERT INTO audit_logs (table_name, record_id, action_type, old_values, new_values, changed_by)
       VALUES ('schedules', $1, 'SCHEDULE_DELETED', '{}'::jsonb, '{}'::jsonb, $2)`,
      [id, operatorName]
    );

    return NextResponse.json({
      success: true,
      message: "Jadwal berhasil dihapus.",
    });
  } catch (error) {
    console.error("DELETE schedule error:", error.message);
    return NextResponse.json(
      { success: false, error: "Gagal menghapus jadwal: " + error.message },
      { status: 500 }
    );
  }
}

// PATCH /api/admin/schedules (Reschedule / Pindahkan slot jadwal secara realtime)
export async function PATCH(request) {
  try {
    const auth = await requireStaff(request, ["ADMIN", "PETUGAS_BIOSKOP", "OFFICER"]);
    if (auth.error) return auth.error;

    const body = await request.json();
    const { id, movieId, studioId, showDate, startTime, endTime, basePrice } = body;
    const operatorName = auth.user.name || "Cinema Administrator";

    if (!id || !studioId || !showDate || !startTime) {
      return NextResponse.json(
        { success: false, error: "ID jadwal, studio, tanggal, dan jam mulai wajib diisi." },
        { status: 400 }
      );
    }

    // 1. Fetch current schedule and movie details
    const currentRes = await query(
      `SELECT s.id, s.movie_id, s.studio_id, s.show_date, s.start_time, s.end_time, s.base_price, st.cinema_id, m.title, m.duration_minutes
       FROM schedules s
       JOIN studios st ON s.studio_id = st.id
       JOIN movies m ON s.movie_id = m.id
       WHERE s.id = $1`,
      [id]
    );

    if (currentRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: "Jadwal tidak ditemukan." }, { status: 404 });
    }

    const currentSchedule = currentRes.rows[0];
    if (auth.user.role !== "ADMIN") {
      if (Number(currentSchedule.cinema_id) !== Number(auth.user.cinemaId)) {
        return NextResponse.json({ success: false, error: "Akses cabang ditolak." }, { status: 403 });
      }
      const targetStudioRes = await query("SELECT cinema_id FROM studios WHERE id = $1", [Number(studioId)]);
      if (targetStudioRes.rows.length === 0 || Number(targetStudioRes.rows[0].cinema_id) !== Number(auth.user.cinemaId)) {
        return NextResponse.json({ success: false, error: "Tidak dapat memindahkan jadwal ke studio cabang lain." }, { status: 403 });
      }
    }
    const targetMovieId = movieId ? Number(movieId) : currentSchedule.movie_id;
    let duration = currentSchedule.duration_minutes || 120;
    if (movieId && Number(movieId) !== Number(currentSchedule.movie_id)) {
      const mRes = await query("SELECT duration_minutes FROM movies WHERE id = $1", [targetMovieId]);
      if (mRes.rows.length > 0) duration = mRes.rows[0].duration_minutes || 120;
    }

    const formattedStartTime = startTime.length === 5 ? `${startTime}:00` : startTime;
    const formattedEndTime = endTime
      ? (endTime.length === 5 ? `${endTime}:00` : endTime)
      : addMinutesToTime(formattedStartTime, duration + 15);
    const targetPrice = basePrice !== undefined ? Number(basePrice) : Number(currentSchedule.base_price);

    // 2. Collision check excluding this schedule itself
    const conflictRes = await query(
      `SELECT s.id, s.start_time, s.end_time, m.title AS movie_title, st.name AS studio_name
       FROM schedules s
       JOIN movies m ON s.movie_id = m.id
       JOIN studios st ON s.studio_id = st.id
       WHERE s.studio_id = $1
         AND s.show_date = $2
         AND s.id != $3
         AND s.start_time < $4::time
         AND s.end_time > $5::time
       LIMIT 1`,
      [studioId, showDate, id, formattedEndTime, formattedStartTime]
    );

    if (conflictRes.rows.length > 0) {
      const conflict = conflictRes.rows[0];
      const confStart = String(conflict.start_time).slice(0, 5);
      const confEnd = String(conflict.end_time).slice(0, 5);
      return NextResponse.json(
        {
          success: false,
          conflict: true,
          error: `Tabrakan jadwal: ${conflict.studio_name} sudah terisi film "${conflict.movie_title}" (${confStart} - ${confEnd}). Pergeseran dibatalkan.`,
        },
        { status: 409 }
      );
    }

    // 3. Update the schedule in PostgreSQL
    const updateRes = await query(
      `UPDATE schedules
       SET movie_id = $2,
           studio_id = $3,
           show_date = $4,
           start_time = $5,
           end_time = $6,
           base_price = $7
       WHERE id = $1
       RETURNING id, movie_id, studio_id, TO_CHAR(show_date, 'YYYY-MM-DD') AS show_date, start_time, end_time, base_price, status`,
      [id, targetMovieId, studioId, showDate, formattedStartTime, formattedEndTime, targetPrice]
    );

    // 4. Log to audit_logs
    await query(
      `INSERT INTO audit_logs (table_name, record_id, action_type, old_values, new_values, changed_by)
       VALUES ('schedules', $1, 'SCHEDULE_RESCHEDULED', $2, $3, $4)`,
      [
        id,
        JSON.stringify({
          studio_id: currentSchedule.studio_id,
          show_date: currentSchedule.show_date,
          start_time: currentSchedule.start_time,
          end_time: currentSchedule.end_time,
        }),
        JSON.stringify({
          studio_id: studioId,
          show_date: showDate,
          start_time: formattedStartTime,
          end_time: formattedEndTime,
        }),
        operatorName || "Cinema Administrator",
      ]
    );

    return NextResponse.json({
      success: true,
      message: `Jadwal "${currentSchedule.title}" berhasil dipindahkan ke jam ${formattedStartTime.slice(0, 5)} - ${formattedEndTime.slice(0, 5)}.`,
      schedule: updateRes.rows[0],
    });
  } catch (error) {
    console.error("PATCH schedule error:", error.message);
    return NextResponse.json(
      { success: false, error: "Gagal memindahkan jadwal: " + error.message },
      { status: 500 }
    );
  }
}
