import { NextResponse } from "next/server";
import { getPool, query } from "@/lib/db";
import { initDatabase } from "@/lib/init-db";
import { requireStaff } from "@/lib/session";

const VALID_CATEGORIES = new Set([
  "INDIVIDUAL_DESK",
  "GROUP_DESK",
  "STUDY_ROOM",
  "COLLABORATE_ROOM",
  "TOILET",
  "STAIRS",
  "ELEVATOR",
  "ENTRANCE",
  "PANTRY",
  "MUSHOLLA",
  "PRINTER",
]);

const DEFAULT_CATEGORY_PRICES = {
  INDIVIDUAL_DESK: 25000,
  GROUP_DESK: 45000,
  STUDY_ROOM: 85000,
  COLLABORATE_ROOM: 150000,
};

function normalizeCategory(cat) {
  const upper = String(cat || "INDIVIDUAL_DESK").trim().toUpperCase();
  return VALID_CATEGORIES.has(upper) ? upper : "INDIVIDUAL_DESK";
}

export async function GET(request) {
  try {
    const auth = await requireStaff(request, ["ADMIN", "OFFICER"]);
    if (auth.error) return auth.error;

    await initDatabase();

    let venueRes = await query("SELECT id, name, category_prices FROM public.venues ORDER BY id ASC LIMIT 1");
    if (venueRes.rows.length === 0) {
      venueRes = await query(
        `INSERT INTO public.venues (name, city, address) VALUES ('TitikFokus Hub SCBD', 'JAKARTA', 'Jl. Sudirman No. 1') RETURNING id, name, category_prices`
      );
    }
    const venue = venueRes.rows[0];
    const categoryPrices = {
      ...DEFAULT_CATEGORY_PRICES,
      ...(venue?.category_prices && typeof venue.category_prices === "object" ? venue.category_prices : {}),
    };

    let floorsRes = await query(
      `SELECT id, venue_id, name, floor_number, COALESCE(grid_cols, 10)::int AS grid_cols, COALESCE(grid_rows, 8)::int AS grid_rows, total_capacity
       FROM public.rooms
       ORDER BY COALESCE(floor_number, 1) ASC, id ASC`
    );

    if (floorsRes.rows.length === 0) {
      const created = await query(
        `INSERT INTO public.rooms (venue_id, name, room_type, floor_number, grid_cols, grid_rows, total_capacity)
         VALUES ($1, 'Lantai 1', 'FLOOR', 1, 10, 8, 0)
         RETURNING id, venue_id, name, floor_number, grid_cols, grid_rows, total_capacity`,
        [venue.id]
      );
      floorsRes = { rows: created.rows };
    }

    const desksRes = await query(
      `SELECT id, room_id, desk_number, row_label, seat_number,
              COALESCE(pos_x, 0)::int AS pos_x,
              COALESCE(pos_y, 0)::int AS pos_y,
              COALESCE(width_cells, 1)::int AS width_cells,
              COALESCE(height_cells, 1)::int AS height_cells,
              COALESCE(space_category, 'INDIVIDUAL_DESK') AS space_category,
              COALESCE(hourly_price, 25000)::int AS hourly_price,
              COALESCE(rotation, 0)::int AS rotation,
              COALESCE(is_active, TRUE) AS is_active
       FROM public.desks
       WHERE COALESCE(is_active, TRUE) = TRUE
       ORDER BY COALESCE(pos_y, 0) ASC, COALESCE(pos_x, 0) ASC, id ASC`
    );

    const FACILITY_CATS = new Set(["TOILET", "STAIRS", "ELEVATOR", "ENTRANCE", "PANTRY", "MUSHOLLA", "PRINTER"]);
    const desksByFloor = new Map();
    for (const d of desksRes.rows) {
      const fid = Number(d.room_id);
      const cat = String(d.space_category || "INDIVIDUAL_DESK").toUpperCase();
      const masterPrice = FACILITY_CATS.has(cat)
        ? 0
        : categoryPrices[cat] !== undefined
          ? Number(categoryPrices[cat])
          : Number(d.hourly_price || 5000);
      if (!desksByFloor.has(fid)) desksByFloor.set(fid, []);
      desksByFloor.get(fid).push({ ...d, hourly_price: masterPrice });
    }

    const floors = floorsRes.rows.map((f) => ({
      ...f,
      desks: desksByFloor.get(Number(f.id)) || [],
    }));

    return NextResponse.json({ success: true, venue, categoryPrices, floors });
  } catch (err) {
    console.error("GET /api/admin/floors error:", err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireStaff(request, ["ADMIN", "OFFICER"]);
    if (auth.error) return auth.error;

    await initDatabase();
    const body = await request.json();
    const { name, floorNumber, gridCols = 10, gridRows = 8 } = body;

    if (!name || !String(name).trim()) {
      return NextResponse.json({ success: false, error: "Nama lantai wajib diisi." }, { status: 400 });
    }

    let venueRes = await query("SELECT id FROM public.venues ORDER BY id ASC LIMIT 1");
    if (venueRes.rows.length === 0) {
      venueRes = await query(
        `INSERT INTO public.venues (name, city, address) VALUES ('TitikFokus Hub', 'JAKARTA', 'Jl. Sudirman No. 1') RETURNING id`
      );
    }
    const venueId = venueRes.rows[0].id;

    const cols = Math.max(4, Math.min(20, Number(gridCols) || 10));
    const rows = Math.max(4, Math.min(16, Number(gridRows) || 8));
    const floorNum = Math.max(1, Number(floorNumber) || 1);

    const ins = await query(
      `INSERT INTO public.rooms (venue_id, name, room_type, floor_number, grid_cols, grid_rows, total_capacity)
       VALUES ($1, $2, 'FLOOR', $3, $4, $5, 0)
       RETURNING id, venue_id, name, floor_number, grid_cols, grid_rows, total_capacity`,
      [venueId, String(name).trim(), floorNum, cols, rows]
    );

    return NextResponse.json({ success: true, floor: { ...ins.rows[0], desks: [] } });
  } catch (err) {
    console.error("POST /api/admin/floors error:", err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function PUT(request) {
  const pool = getPool();
  const client = await pool.connect();
  try {
    const auth = await requireStaff(request, ["ADMIN", "OFFICER"]);
    if (auth.error) return auth.error;

    await initDatabase();
    const body = await request.json();
    const { floorId, name, floorNumber, gridCols, gridRows, desks, categoryPrices } = body;

    if (!floorId) {
      return NextResponse.json({ success: false, error: "floorId wajib diisi." }, { status: 400 });
    }

    await client.query("BEGIN");

    let resolvedPrices = { ...DEFAULT_CATEGORY_PRICES };
    const vRes = await client.query(`SELECT id, category_prices FROM public.venues ORDER BY id ASC LIMIT 1`);
    if (vRes.rows.length > 0) {
      resolvedPrices = {
        ...resolvedPrices,
        ...(vRes.rows[0].category_prices && typeof vRes.rows[0].category_prices === "object"
          ? vRes.rows[0].category_prices
          : {}),
      };
    }
    if (categoryPrices && typeof categoryPrices === "object") {
      for (const k of Object.keys(DEFAULT_CATEGORY_PRICES)) {
        if (categoryPrices[k] !== undefined) {
          resolvedPrices[k] = Math.max(0, Number(categoryPrices[k]) || 0);
        }
      }
      if (vRes.rows.length > 0) {
        await client.query(`UPDATE public.venues SET category_prices = $1::jsonb WHERE id = $2`, [
          JSON.stringify(resolvedPrices),
          vRes.rows[0].id,
        ]);
      }
      // Sync universal category prices across normalized desk_categories and all active desks
      for (const [catKey, catPrice] of Object.entries(resolvedPrices)) {
        await client.query(
          `UPDATE public.desk_categories SET hourly_price = $1, updated_at = CURRENT_TIMESTAMP WHERE code = $2`,
          [catPrice, catKey]
        ).catch(() => {});
        await client.query(
          `UPDATE public.desks SET hourly_price = $1 WHERE space_category = $2 AND COALESCE(is_active, TRUE) = TRUE`,
          [catPrice, catKey]
        );
      }
    }

    const cols = Math.max(4, Math.min(20, Number(gridCols) || 10));
    const rows = Math.max(4, Math.min(16, Number(gridRows) || 8));

    if (name || floorNumber || gridCols || gridRows) {
      await client.query(
        `UPDATE public.rooms
         SET name = COALESCE($1, name),
             floor_number = COALESCE($2, floor_number),
             grid_cols = $3,
             grid_rows = $4
         WHERE id = $5`,
        [
          name ? String(name).trim() : null,
          floorNumber ? Number(floorNumber) : null,
          cols,
          rows,
          Number(floorId),
        ]
      );
    }

    if (Array.isArray(desks)) {
      const existingRes = await client.query(
        `SELECT id FROM public.desks WHERE room_id = $1`,
        [Number(floorId)]
      );
      const existingIds = new Set(existingRes.rows.map((r) => Number(r.id)));
      const keptIds = new Set();

      for (let i = 0; i < desks.length; i++) {
        const d = desks[i];
        const deskCode = String(d.desk_number || `M${i + 1}`).trim().slice(0, 20);
        const posX = Math.max(0, Math.min(cols - 1, Number(d.pos_x) || 0));
        const posY = Math.max(0, Math.min(rows - 1, Number(d.pos_y) || 0));
        const widthCells = Math.max(1, Math.min(cols - posX, Number(d.width_cells) || 1));
        const heightCells = Math.max(1, Math.min(rows - posY, Number(d.height_cells) || 1));
        const category = normalizeCategory(d.space_category);
        const hourlyPrice =
          resolvedPrices[category] !== undefined
            ? Number(resolvedPrices[category])
            : Math.max(0, Number(d.hourly_price) || 0);
        const rotation = [0, 90, 180, 270].includes(Number(d.rotation)) ? Number(d.rotation) : 0;
        const rowLabel = String.fromCharCode(65 + (posY % 26));
        const seatNum = posX + 1;

        if (d.id && existingIds.has(Number(d.id))) {
          await client.query(
            `UPDATE public.desks
             SET desk_number = $1,
                 row_label = $2,
                 seat_number = $3,
                 pos_x = $4,
                 pos_y = $5,
                 width_cells = $6,
                 height_cells = $7,
                 space_category = $8,
                 hourly_price = $9,
                 rotation = $10,
                 is_active = TRUE
             WHERE id = $11 AND room_id = $12`,
            [deskCode, rowLabel, seatNum, posX, posY, widthCells, heightCells, category, hourlyPrice, rotation, Number(d.id), Number(floorId)]
          );
          keptIds.add(Number(d.id));
        } else {
          const ins = await client.query(
            `INSERT INTO public.desks
               (room_id, row_label, desk_number, seat_number, desk_tier, pos_x, pos_y, width_cells, height_cells, space_category, hourly_price, rotation, is_active)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, TRUE)
             ON CONFLICT (room_id, row_label, desk_number)
             DO UPDATE SET
               seat_number = EXCLUDED.seat_number,
               pos_x = EXCLUDED.pos_x,
               pos_y = EXCLUDED.pos_y,
               width_cells = EXCLUDED.width_cells,
               height_cells = EXCLUDED.height_cells,
               space_category = EXCLUDED.space_category,
               hourly_price = EXCLUDED.hourly_price,
               rotation = EXCLUDED.rotation,
               is_active = TRUE
             RETURNING id`,
            [Number(floorId), rowLabel, deskCode, seatNum, category, posX, posY, widthCells, heightCells, category, hourlyPrice, rotation]
          );
          keptIds.add(Number(ins.rows[0].id));
        }
      }

      // Soft-deactivate desks removed from the layout (so historical bookings FK remain intact)
      const toDeactivate = [...existingIds].filter((id) => !keptIds.has(id));
      if (toDeactivate.length > 0) {
        await client.query(
          `UPDATE public.desks SET is_active = FALSE WHERE room_id = $1 AND id = ANY($2::int[])`,
          [Number(floorId), toDeactivate]
        );
      }

      await client.query(
        `UPDATE public.rooms SET total_capacity = $1 WHERE id = $2`,
        [desks.length, Number(floorId)]
      );
    }

    await client.query("COMMIT");

    const updatedDesks = await query(
      `SELECT id, room_id, desk_number, row_label, seat_number,
              pos_x, pos_y, width_cells, height_cells, space_category, hourly_price, COALESCE(rotation, 0)::int AS rotation, is_active
       FROM public.desks
       WHERE room_id = $1 AND COALESCE(is_active, TRUE) = TRUE
       ORDER BY pos_y ASC, pos_x ASC, id ASC`,
      [Number(floorId)]
    );

    return NextResponse.json({ success: true, desks: updatedDesks.rows });
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("PUT /api/admin/floors error:", err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  } finally {
    client.release();
  }
}

export async function DELETE(request) {
  try {
    const auth = await requireStaff(request, ["ADMIN", "OFFICER"]);
    if (auth.error) return auth.error;

    const { searchParams } = new URL(request.url);
    const floorId = Number(searchParams.get("floorId"));
    if (!floorId) {
      return NextResponse.json({ success: false, error: "floorId wajib diisi." }, { status: 400 });
    }

    // Remove legacy unused time_slots on this room so DELETE succeeds cleanly
    await query(
      `DELETE FROM public.time_slots ts
       WHERE ts.room_id = $1
         AND NOT EXISTS (SELECT 1 FROM public.bookings b WHERE b.slot_id = ts.id)`,
      [floorId]
    );
    await query(`DELETE FROM public.desks d WHERE d.room_id = $1 AND NOT EXISTS (SELECT 1 FROM public.booking_desks bd WHERE bd.desk_id = d.id)`, [floorId]);
    await query(`UPDATE public.desks SET is_active = FALSE WHERE room_id = $1`, [floorId]);

    try {
      await query(`DELETE FROM public.rooms WHERE id = $1`, [floorId]);
    } catch {
      return NextResponse.json(
        { success: false, error: "Lantai ini memiliki riwayat transaksi sehingga tidak dapat dihapus (silakan ubah namanya saja)." },
        { status: 400 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("DELETE /api/admin/floors error:", err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
