import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { requireStaff } from "@/lib/session";

export async function GET(request) {
  try {
    const auth = await requireStaff(request, ["ADMIN", "OFFICER"]);
    if (auth.error) return auth.error;

    const { searchParams } = new URL(request.url);
    const roomId = searchParams.get("roomId");

    if (!roomId) {
      return NextResponse.json(
        { success: false, error: "roomId wajib disertakan." },
        { status: 400 }
      );
    }

    const desksRes = await query(
      `SELECT id, room_id, desk_number, row_label, seat_number, desk_tier, price_multiplier
       FROM public.desks
       WHERE room_id = $1
       ORDER BY row_label ASC, seat_number ASC`,
      [Number(roomId)]
    );

    return NextResponse.json({
      success: true,
      desks: desksRes.rows,
    });
  } catch (error) {
    console.error("GET room desks error:", error);
    return NextResponse.json(
      { success: false, error: "Gagal mengambil denah meja: " + error.message },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    const auth = await requireStaff(request, ["ADMIN", "OFFICER"]);
    if (auth.error) return auth.error;

    const body = await request.json();
    const {
      name,
      roomType = "OPEN_DESK",
      rowsCount = 4,
      colsCount = 6,
    } = body;
    const operatorName = auth.user.name || "Administrator";

    if (!name) {
      return NextResponse.json(
        { success: false, error: "Nama zona/ruangan wajib diisi." },
        { status: 400 }
      );
    }

    const venueRes = await query("SELECT id FROM public.venues ORDER BY id ASC LIMIT 1");
    if (venueRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: "Lokasi utama belum tersedia." }, { status: 404 });
    }
    const targetVenueId = venueRes.rows[0].id;

    const rows = Math.max(1, Math.min(12, Number(rowsCount) || 4));
    const cols = Math.max(1, Math.min(16, Number(colsCount) || 6));
    const totalCapacity = rows * cols;

    const roomRes = await query(
      `INSERT INTO public.rooms (venue_id, name, room_type, total_capacity)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [targetVenueId, name.trim(), roomType, totalCapacity]
    );
    const createdRoom = roomRes.rows[0];

    const defaultTier = roomType === "PRIVATE_OFFICE" ? "VIP" : roomType === "MEETING_ROOM" ? "MEETING" : "STANDARD";
    const defaultMultiplier = roomType === "PRIVATE_OFFICE" ? 1.5 : 1.0;
    const rowLetters = "ABCDEFGHIJKL";

    const values = [];
    const placeholders = [];
    let paramIdx = 1;
    for (let r = 0; r < rows; r++) {
      const rowLabel = rowLetters[r];
      for (let c = 1; c <= cols; c++) {
        const deskNum = `${rowLabel}${c}`;
        placeholders.push(`($${paramIdx++}, $${paramIdx++}, $${paramIdx++}, $${paramIdx++}, $${paramIdx++}, $${paramIdx++})`);
        values.push(createdRoom.id, deskNum, rowLabel, c, defaultTier, defaultMultiplier);
      }
    }

    if (placeholders.length > 0) {
      await query(
        `INSERT INTO public.desks (room_id, desk_number, row_label, seat_number, desk_tier, price_multiplier)
         VALUES ${placeholders.join(", ")}`,
        values
      );
    }

    await query(
      `INSERT INTO public.audit_logs (table_name, record_id, action_type, old_values, new_values, changed_by)
       VALUES ('rooms', $1, 'INSERT', '{}'::jsonb, $2::jsonb, $3)`,
      [createdRoom.id, JSON.stringify(createdRoom), operatorName]
    );

    return NextResponse.json({ success: true, room: createdRoom });
  } catch (error) {
    console.error("Create room error:", error);
    return NextResponse.json(
      { success: false, error: "Gagal menambahkan zona/ruangan: " + error.message },
      { status: 500 }
    );
  }
}

export async function PUT(request) {
  try {
    const auth = await requireStaff(request, ["ADMIN", "OFFICER"]);
    if (auth.error) return auth.error;

    const body = await request.json();
    const { roomId, desks } = body;
    const operatorName = auth.user.name || "Administrator";

    if (!roomId || !Array.isArray(desks)) {
      return NextResponse.json(
        { success: false, error: "roomId dan daftar meja wajib diisi." },
        { status: 400 }
      );
    }

    const rId = Number(roomId);
    const existingRes = await query(
      `SELECT d.id, d.desk_number, d.row_label, d.seat_number, d.desk_tier, d.price_multiplier,
              EXISTS(SELECT 1 FROM public.booking_desks bd WHERE bd.desk_id = d.id) AS is_referenced
       FROM public.desks d
       WHERE d.room_id = $1`,
      [rId]
    );

    const existingMap = new Map();
    existingRes.rows.forEach((row) => {
      existingMap.set(`${row.row_label}-${row.seat_number}`, row);
    });

    const incomingKeys = new Set();
    for (const item of desks) {
      const key = `${item.row_label}-${Number(item.seat_number)}`;
      incomingKeys.add(key);
      const deskNum = item.desk_number || `${item.row_label}${Number(item.seat_number)}`;

      const existing = existingMap.get(key);
      if (existing) {
        await query(
          `UPDATE public.desks SET desk_number = $1, desk_tier = $2, price_multiplier = $3 WHERE id = $4`,
          [deskNum, item.desk_tier || "STANDARD", Number(item.price_multiplier) || 1.0, existing.id]
        );
      } else {
        await query(
          `INSERT INTO public.desks (room_id, desk_number, row_label, seat_number, desk_tier, price_multiplier)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [rId, deskNum, item.row_label, Number(item.seat_number), item.desk_tier || "STANDARD", Number(item.price_multiplier) || 1.0]
        );
      }
    }

    for (const row of existingRes.rows) {
      const key = `${row.row_label}-${row.seat_number}`;
      if (!incomingKeys.has(key) && !row.is_referenced) {
        await query(`DELETE FROM public.desks WHERE id = $1`, [row.id]);
      }
    }

    const countRes = await query(`SELECT COUNT(*)::int AS cnt FROM public.desks WHERE room_id = $1`, [rId]);
    const finalCapacity = countRes.rows[0].cnt;

    await query(`UPDATE public.rooms SET total_capacity = $1 WHERE id = $2`, [finalCapacity, rId]);

    await query(
      `INSERT INTO public.audit_logs (table_name, record_id, action_type, old_values, new_values, changed_by)
       VALUES ('desks', $1, 'UPDATE', '{}'::jsonb, $2::jsonb, $3)`,
      [rId, JSON.stringify({ total_capacity: finalCapacity }), operatorName]
    );

    return NextResponse.json({
      success: true,
      totalCapacity: finalCapacity,
    });
  } catch (error) {
    console.error("Update desk map error:", error);
    return NextResponse.json(
      { success: false, error: "Gagal menyimpan denah meja: " + error.message },
      { status: 500 }
    );
  }
}
