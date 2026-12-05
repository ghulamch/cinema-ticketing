import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { requireStaff } from "@/lib/session";

export async function GET(request) {
  try {
    const auth = await requireStaff(request, ["ADMIN", "PETUGAS_BIOSKOP", "OFFICER"]);
    if (auth.error) return auth.error;

    const { searchParams } = new URL(request.url);
    const studioId = searchParams.get("studioId");

    if (!studioId) {
      return NextResponse.json(
        { success: false, error: "studioId wajib disertakan." },
        { status: 400 }
      );
    }

    if (auth.user.role !== "ADMIN") {
      const studioOwnerRes = await query("SELECT cinema_id FROM studios WHERE id = $1", [Number(studioId)]);
      if (studioOwnerRes.rows.length === 0 || Number(studioOwnerRes.rows[0].cinema_id) !== Number(auth.user.cinemaId)) {
        return NextResponse.json({ success: false, error: "Akses cabang ditolak." }, { status: 403 });
      }
    }

    const seatsRes = await query(
      `SELECT id, studio_id, row_label, seat_number, seat_tier, price_multiplier
       FROM seats
       WHERE studio_id = $1
       ORDER BY row_label ASC, seat_number ASC`,
      [Number(studioId)]
    );

    return NextResponse.json({
      success: true,
      seats: seatsRes.rows,
    });
  } catch (error) {
    console.error("GET studio seats error:", error);
    return NextResponse.json(
      { success: false, error: "Gagal mengambil denah kursi: " + error.message },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    const auth = await requireStaff(request, ["ADMIN", "PETUGAS_BIOSKOP", "OFFICER"]);
    if (auth.error) return auth.error;

    const body = await request.json();
    const {
      cinemaId,
      name,
      studioType = "REGULAR",
      rowsCount = 8,
      colsCount = 8,
    } = body;
    const operatorName = auth.user.name || "Superadmin";

    const targetCinemaId = auth.user.role === "ADMIN" ? Number(cinemaId) : Number(auth.user.cinemaId);
    if (!targetCinemaId || !name) {
      return NextResponse.json(
        { success: false, error: "Cabang bioskop dan nama studio wajib diisi." },
        { status: 400 }
      );
    }
    if (auth.user.role !== "ADMIN" && cinemaId && Number(cinemaId) !== Number(auth.user.cinemaId)) {
      return NextResponse.json({ success: false, error: "Tidak dapat membuat studio di cabang lain." }, { status: 403 });
    }

    const rows = Math.max(1, Math.min(14, Number(rowsCount) || 8));
    const cols = Math.max(1, Math.min(18, Number(colsCount) || 8));
    const totalCapacity = rows * cols;

    const studioRes = await query(
      `INSERT INTO studios (cinema_id, name, studio_type, total_capacity)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [targetCinemaId, name.trim(), studioType, totalCapacity]
    );
    const createdStudio = studioRes.rows[0];

    // Auto-generate physical seats in seats table
    const defaultTier = studioType === "VIPOLOS" ? "VIP" : "STANDARD";
    const defaultMultiplier = studioType === "VIPOLOS" ? 1.5 : 1.0;
    const rowLetters = "ABCDEFGHIJKLMN";

    const values = [];
    const placeholders = [];
    let paramIdx = 1;
    for (let r = 0; r < rows; r++) {
      const rowLabel = rowLetters[r];
      for (let c = 1; c <= cols; c++) {
        placeholders.push(`($${paramIdx++}, $${paramIdx++}, $${paramIdx++}, $${paramIdx++}, $${paramIdx++})`);
        values.push(createdStudio.id, rowLabel, c, defaultTier, defaultMultiplier);
      }
    }

    if (placeholders.length > 0) {
      await query(
        `INSERT INTO seats (studio_id, row_label, seat_number, seat_tier, price_multiplier)
         VALUES ${placeholders.join(", ")}`,
        values
      );
    }

    await query(
      `INSERT INTO audit_logs (table_name, record_id, action_type, old_values, new_values, changed_by)
       VALUES ('studios', $1, 'INSERT', '{}'::jsonb, $2::jsonb, $3)`,
      [createdStudio.id, JSON.stringify(createdStudio), operatorName]
    );

    return NextResponse.json({ success: true, studio: createdStudio });
  } catch (error) {
    console.error("Create studio error:", error);
    return NextResponse.json(
      { success: false, error: "Gagal menambahkan studio: " + error.message },
      { status: 500 }
    );
  }
}

export async function PUT(request) {
  try {
    const auth = await requireStaff(request, ["ADMIN", "PETUGAS_BIOSKOP", "OFFICER"]);
    if (auth.error) return auth.error;

    const body = await request.json();
    const { studioId, seats } = body;
    const operatorName = auth.user.name || "Superadmin";

    if (!studioId || !Array.isArray(seats)) {
      return NextResponse.json(
        { success: false, error: "studioId dan daftar kursi wajib diisi." },
        { status: 400 }
      );
    }

    const sId = Number(studioId);
    if (auth.user.role !== "ADMIN") {
      const studioOwnerRes = await query("SELECT cinema_id FROM studios WHERE id = $1", [sId]);
      if (studioOwnerRes.rows.length === 0 || Number(studioOwnerRes.rows[0].cinema_id) !== Number(auth.user.cinemaId)) {
        return NextResponse.json({ success: false, error: "Akses cabang ditolak." }, { status: 403 });
      }
    }

    // Fetch existing seats and which ones have booking_seats references
    const existingRes = await query(
      `SELECT s.id, s.row_label, s.seat_number, s.seat_tier, s.price_multiplier,
              EXISTS(SELECT 1 FROM booking_seats bs WHERE bs.seat_id = s.id) AS is_referenced
       FROM seats s
       WHERE s.studio_id = $1`,
      [sId]
    );

    const existingMap = new Map();
    existingRes.rows.forEach((row) => {
      existingMap.set(`${row.row_label}-${row.seat_number}`, row);
    });

    const incomingKeys = new Set();
    for (const item of seats) {
      const key = `${item.row_label}-${Number(item.seat_number)}`;
      incomingKeys.add(key);

      const existing = existingMap.get(key);
      if (existing) {
        await query(
          `UPDATE seats SET seat_tier = $1, price_multiplier = $2 WHERE id = $3`,
          [item.seat_tier || "STANDARD", Number(item.price_multiplier) || 1.0, existing.id]
        );
      } else {
        await query(
          `INSERT INTO seats (studio_id, row_label, seat_number, seat_tier, price_multiplier)
           VALUES ($1, $2, $3, $4, $5)`,
          [sId, item.row_label, Number(item.seat_number), item.seat_tier || "STANDARD", Number(item.price_multiplier) || 1.0]
        );
      }
    }

    // Delete seats removed by user ONLY if not referenced by historical booking_seats
    for (const row of existingRes.rows) {
      const key = `${row.row_label}-${row.seat_number}`;
      if (!incomingKeys.has(key) && !row.is_referenced) {
        await query(`DELETE FROM seats WHERE id = $1`, [row.id]);
      }
    }

    // Recalculate exact seat count in DB
    const countRes = await query(`SELECT COUNT(*)::int AS cnt FROM seats WHERE studio_id = $1`, [sId]);
    const finalCapacity = countRes.rows[0].cnt;

    await query(`UPDATE studios SET total_capacity = $1 WHERE id = $2`, [finalCapacity, sId]);

    await query(
      `INSERT INTO audit_logs (table_name, record_id, action_type, old_values, new_values, changed_by)
       VALUES ('seats', $1, 'UPDATE', '{}'::jsonb, $2::jsonb, $3)`,
      [sId, JSON.stringify({ total_capacity: finalCapacity }), operatorName]
    );

    return NextResponse.json({
      success: true,
      totalCapacity: finalCapacity,
    });
  } catch (error) {
    console.error("Update seat map error:", error);
    return NextResponse.json(
      { success: false, error: "Gagal menyimpan denah kursi: " + error.message },
      { status: 500 }
    );
  }
}
