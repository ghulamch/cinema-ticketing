import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { initDatabase } from "@/lib/init-db";
import { requireStaff } from "@/lib/session";

function addMinutesToTime(timeStr, minutesToAdd) {
  const [h, m] = timeStr.split(":").map(Number);
  const totalMinutes = h * 60 + m + minutesToAdd;
  const newH = Math.floor(totalMinutes / 60) % 24;
  const newM = totalMinutes % 60;
  return `${String(newH).padStart(2, "0")}:${String(newM).padStart(2, "0")}:00`;
}

function addDaysToDateStr(dateStr, days) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().split("T")[0];
}

// GET /api/admin/slots
export async function GET(request) {
  try {
    const auth = await requireStaff(request);
    if (auth.error) return auth.error;

    const { searchParams } = new URL(request.url);
    const date = searchParams.get("date");
    const roomId = searchParams.get("roomId");

    let sql = `
      SELECT
        ts.id,
        ts.space_id,
        ts.room_id,
        TO_CHAR(ts.slot_date, 'YYYY-MM-DD') AS slot_date,
        ts.start_time,
        ts.end_time,
        ts.base_price,
        ts.status,
        sp.title AS space_title,
        sp.duration_minutes,
        sp.capacity_label,
        sp.category,
        sp.booking_mode,
        sp.image_src AS poster_src,
        rm.name AS room_name,
        rm.room_type
      FROM public.time_slots ts
      JOIN public.spaces sp ON ts.space_id = sp.id
      JOIN public.rooms rm ON ts.room_id = rm.id
      WHERE 1=1
    `;
    const params = [];

    if (date) {
      params.push(date);
      sql += ` AND ts.slot_date = $${params.length}`;
    }

    if (roomId) {
      params.push(Number(roomId));
      sql += ` AND ts.room_id = $${params.length}`;
    }

    sql += ` ORDER BY ts.slot_date ASC, ts.start_time ASC`;

    const res = await query(sql, params);
    return NextResponse.json({ success: true, slots: res.rows });
  } catch (error) {
    console.error("GET slots error:", error.message);
    return NextResponse.json(
      { success: false, error: "Gagal memuat sesi waktu: " + error.message },
      { status: 500 }
    );
  }
}

// POST /api/admin/slots
export async function POST(request) {
  try {
    const auth = await requireStaff(request, ["ADMIN", "OFFICER"]);
    if (auth.error) return auth.error;

    const body = await request.json();
    const operatorName = auth.user.name || "Workspace Administrator";

    try {
      await initDatabase();
    } catch {
      // Continue
    }

    if (body.action === "COPY_DAY") {
      const { sourceDate, targetDays = 7, roomIds = [] } = body;
      if (!sourceDate || !Array.isArray(roomIds) || roomIds.length === 0) {
        return NextResponse.json(
          { success: false, error: "Tanggal sumber dan zona/ruangan wajib diisi." },
          { status: 400 }
        );
      }

      const cleanRoomIds = roomIds.map(Number).filter((n) => Number.isFinite(n) && n > 0);
      const sourceRes = await query(
        `SELECT space_id, room_id, start_time, end_time, base_price
         FROM public.time_slots
         WHERE slot_date = $1 AND room_id = ANY($2::int[])`,
        [sourceDate, cleanRoomIds]
      );

      if (sourceRes.rows.length === 0) {
        return NextResponse.json(
          { success: false, error: "Tidak ada sesi waktu di tanggal sumber untuk disalin." },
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
            `SELECT id FROM public.time_slots
             WHERE room_id = $1 AND slot_date = $2
               AND start_time < $3::time AND end_time > $4::time
             LIMIT 1`,
            [s.room_id, targetDate, s.end_time, s.start_time]
          );

          if (conflictRes.rows.length > 0) {
            skippedCount++;
            continue;
          }

          await query(
            `INSERT INTO public.time_slots (space_id, room_id, slot_date, start_time, end_time, base_price, status)
             VALUES ($1, $2, $3, $4, $5, $6, 'OPEN')`,
            [s.space_id, s.room_id, targetDate, s.start_time, s.end_time, s.base_price]
          );
          createdCount++;
        }
      }

      await query(
        `INSERT INTO public.audit_logs (table_name, record_id, action_type, old_values, new_values, changed_by)
         VALUES ('time_slots', 0, 'COPY_WEEK', '{}'::jsonb, $1::jsonb, $2)`,
        [JSON.stringify({ sourceDate, daysToCopy, createdCount, skippedCount }), operatorName]
      );

      return NextResponse.json({ success: true, createdCount, skippedCount });
    }

    const { spaceId, roomId, slotDate, startTime, basePrice, repeatDays = 1 } = body;

    if (!spaceId || !roomId || !slotDate || !startTime) {
      return NextResponse.json(
        { success: false, error: "Ruang kerja, zona, tanggal, dan jam mulai wajib diisi." },
        { status: 400 }
      );
    }

    const spaceRes = await query(
      "SELECT id, title, duration_minutes, base_price FROM public.spaces WHERE id = $1",
      [Number(spaceId)]
    );

    if (spaceRes.rows.length === 0) {
      return NextResponse.json(
        { success: false, error: "Ruang kerja tidak ditemukan." },
        { status: 404 }
      );
    }

    const space = spaceRes.rows[0];
    const duration = space.duration_minutes || 120;
    const formattedStartTime = startTime.length === 5 ? `${startTime}:00` : startTime;
    const formattedEndTime = body.endTime
      ? (body.endTime.length === 5 ? `${body.endTime}:00` : body.endTime)
      : addMinutesToTime(formattedStartTime, duration);
    const price = basePrice || space.base_price || 45000;
    const totalDays = Math.max(1, Math.min(30, Number(repeatDays) || 1));

    if (totalDays === 1) {
      const conflictRes = await query(
        `SELECT ts.id, ts.start_time, ts.end_time, sp.title AS space_title, rm.name AS room_name
         FROM public.time_slots ts
         JOIN public.spaces sp ON ts.space_id = sp.id
         JOIN public.rooms rm ON ts.room_id = rm.id
         WHERE ts.room_id = $1 AND ts.slot_date = $2
           AND ts.start_time < $3::time AND ts.end_time > $4::time
         LIMIT 1`,
        [Number(roomId), slotDate, formattedEndTime, formattedStartTime]
      );

      if (conflictRes.rows.length > 0) {
        const conflict = conflictRes.rows[0];
        const confStart = String(conflict.start_time).slice(0, 5);
        const confEnd = String(conflict.end_time).slice(0, 5);

        return NextResponse.json(
          {
            success: false,
            conflict: true,
            error: `Bentrok sesi terdeteksi di ${conflict.room_name}: sudah ada "${conflict.space_title}" pada jam ${confStart} - ${confEnd}.`,
            conflictingSlot: conflict,
          },
          { status: 409 }
        );
      }
    }

    const createdSlots = [];
    let skippedCount = 0;

    for (let d = 0; d < totalDays; d++) {
      const targetDate = addDaysToDateStr(slotDate, d);
      if (totalDays > 1) {
        const conflictRes = await query(
          `SELECT id FROM public.time_slots
           WHERE room_id = $1 AND slot_date = $2
             AND start_time < $3::time AND end_time > $4::time
           LIMIT 1`,
          [Number(roomId), targetDate, formattedEndTime, formattedStartTime]
        );
        if (conflictRes.rows.length > 0) {
          skippedCount++;
          continue;
        }
      }

      const insertRes = await query(
        `INSERT INTO public.time_slots (space_id, room_id, slot_date, start_time, end_time, base_price, status)
         VALUES ($1, $2, $3, $4, $5, $6, 'OPEN')
         RETURNING id, space_id, room_id, TO_CHAR(slot_date, 'YYYY-MM-DD') AS slot_date, start_time, end_time, base_price, status`,
        [Number(spaceId), Number(roomId), targetDate, formattedStartTime, formattedEndTime, price]
      );
      createdSlots.push(insertRes.rows[0]);
    }

    if (createdSlots.length === 0) {
      return NextResponse.json(
        { success: false, error: "Semua tanggal yang dipilih bertabrakan dengan sesi yang sudah ada." },
        { status: 409 }
      );
    }

    const newSlot = createdSlots[0];

    await query(
      `INSERT INTO public.audit_logs (table_name, record_id, action_type, old_values, new_values, changed_by)
       VALUES ('time_slots', $1, 'SLOT_CREATED', '{}'::jsonb, $2, $3)`,
      [
        newSlot.id,
        JSON.stringify({
          space_title: space.title,
          room_id: roomId,
          slot_date: slotDate,
          start_time: formattedStartTime,
          end_time: formattedEndTime,
          base_price: price,
          repeat_days: totalDays,
          created_count: createdSlots.length,
        }),
        operatorName,
      ]
    );

    return NextResponse.json(
      {
        success: true,
        message: `Sesi waktu "${space.title}" berhasil ditambahkan (${createdSlots.length} hari).`,
        slot: newSlot,
        createdCount: createdSlots.length,
        skippedCount,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST slot error:", error.message);
    return NextResponse.json(
      { success: false, error: "Gagal menambahkan sesi waktu: " + error.message },
      { status: 500 }
    );
  }
}

// DELETE /api/admin/slots
export async function DELETE(request) {
  try {
    const auth = await requireStaff(request, ["ADMIN", "OFFICER"]);
    if (auth.error) return auth.error;

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    const operatorName = auth.user.name || "Workspace Administrator";

    if (!id) {
      return NextResponse.json({ success: false, error: "ID sesi wajib diberikan." }, { status: 400 });
    }

    const bookingsCheck = await query("SELECT COUNT(*) FROM public.bookings WHERE slot_id = $1", [id]);
    if (parseInt(bookingsCheck.rows[0].count, 10) > 0) {
      await query("UPDATE public.time_slots SET status = 'CLOSED' WHERE id = $1", [id]);
      return NextResponse.json({
        success: true,
        message: "Sesi memiliki pemesanan aktif, status diubah menjadi CLOSED.",
      });
    }

    await query("DELETE FROM public.time_slots WHERE id = $1", [id]);

    await query(
      `INSERT INTO public.audit_logs (table_name, record_id, action_type, old_values, new_values, changed_by)
       VALUES ('time_slots', $1, 'SLOT_DELETED', '{}'::jsonb, '{}'::jsonb, $2)`,
      [id, operatorName]
    );

    return NextResponse.json({
      success: true,
      message: "Sesi waktu berhasil dihapus.",
    });
  } catch (error) {
    console.error("DELETE slot error:", error.message);
    return NextResponse.json(
      { success: false, error: "Gagal menghapus sesi waktu: " + error.message },
      { status: 500 }
    );
  }
}

// PATCH /api/admin/slots
export async function PATCH(request) {
  try {
    const auth = await requireStaff(request, ["ADMIN", "OFFICER"]);
    if (auth.error) return auth.error;

    const body = await request.json();
    const { id, spaceId, roomId, slotDate, startTime, endTime, basePrice } = body;
    const operatorName = auth.user.name || "Workspace Administrator";

    if (!id || !roomId || !slotDate || !startTime) {
      return NextResponse.json(
        { success: false, error: "ID sesi, zona/ruangan, tanggal, dan jam mulai wajib diisi." },
        { status: 400 }
      );
    }

    const currentRes = await query(
      `SELECT ts.id, ts.space_id, ts.room_id, ts.slot_date, ts.start_time, ts.end_time, ts.base_price, sp.title, sp.duration_minutes
       FROM public.time_slots ts
       JOIN public.spaces sp ON ts.space_id = sp.id
       WHERE ts.id = $1`,
      [id]
    );

    if (currentRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: "Sesi waktu tidak ditemukan." }, { status: 404 });
    }

    const currentSlot = currentRes.rows[0];
    const targetSpaceId = spaceId ? Number(spaceId) : currentSlot.space_id;
    let duration = currentSlot.duration_minutes || 120;
    if (spaceId && Number(spaceId) !== Number(currentSlot.space_id)) {
      const sRes = await query("SELECT duration_minutes FROM public.spaces WHERE id = $1", [targetSpaceId]);
      if (sRes.rows.length > 0) duration = sRes.rows[0].duration_minutes || 120;
    }

    const formattedStartTime = startTime.length === 5 ? `${startTime}:00` : startTime;
    const formattedEndTime = endTime
      ? (endTime.length === 5 ? `${endTime}:00` : endTime)
      : addMinutesToTime(formattedStartTime, duration);
    const targetPrice = basePrice !== undefined ? Number(basePrice) : Number(currentSlot.base_price);

    const conflictRes = await query(
      `SELECT ts.id, ts.start_time, ts.end_time, sp.title AS space_title, rm.name AS room_name
       FROM public.time_slots ts
       JOIN public.spaces sp ON ts.space_id = sp.id
       JOIN public.rooms rm ON ts.room_id = rm.id
       WHERE ts.room_id = $1
         AND ts.slot_date = $2
         AND ts.id != $3
         AND ts.start_time < $4::time
         AND ts.end_time > $5::time
       LIMIT 1`,
      [Number(roomId), slotDate, id, formattedEndTime, formattedStartTime]
    );

    if (conflictRes.rows.length > 0) {
      const conflict = conflictRes.rows[0];
      const confStart = String(conflict.start_time).slice(0, 5);
      const confEnd = String(conflict.end_time).slice(0, 5);
      return NextResponse.json(
        {
          success: false,
          conflict: true,
          error: `Bentrok sesi: ${conflict.room_name} sudah terisi "${conflict.space_title}" (${confStart} - ${confEnd}).`,
        },
        { status: 409 }
      );
    }

    const updateRes = await query(
      `UPDATE public.time_slots
       SET space_id = $2,
           room_id = $3,
           slot_date = $4,
           start_time = $5,
           end_time = $6,
           base_price = $7
       WHERE id = $1
       RETURNING id, space_id, room_id, TO_CHAR(slot_date, 'YYYY-MM-DD') AS slot_date, start_time, end_time, base_price, status`,
      [id, targetSpaceId, Number(roomId), slotDate, formattedStartTime, formattedEndTime, targetPrice]
    );

    await query(
      `INSERT INTO public.audit_logs (table_name, record_id, action_type, old_values, new_values, changed_by)
       VALUES ('time_slots', $1, 'SLOT_RESCHEDULED', $2, $3, $4)`,
      [
        id,
        JSON.stringify({
          room_id: currentSlot.room_id,
          slot_date: currentSlot.slot_date,
          start_time: currentSlot.start_time,
          end_time: currentSlot.end_time,
        }),
        JSON.stringify({
          room_id: roomId,
          slot_date: slotDate,
          start_time: formattedStartTime,
          end_time: formattedEndTime,
        }),
        operatorName,
      ]
    );

    return NextResponse.json({
      success: true,
      message: `Sesi "${currentSlot.title}" berhasil dipindahkan ke jam ${formattedStartTime.slice(0, 5)} - ${formattedEndTime.slice(0, 5)}.`,
      slot: updateRes.rows[0],
    });
  } catch (error) {
    console.error("PATCH slot error:", error.message);
    return NextResponse.json(
      { success: false, error: "Gagal memindahkan sesi waktu: " + error.message },
      { status: 500 }
    );
  }
}
