import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { initDatabase } from "@/lib/init-db";
import { requireStaff } from "@/lib/session";

// GET /api/admin/venue (Single Venue Profile + Rooms summary)
export async function GET(request) {
  try {
    const auth = await requireStaff(request);
    if (auth.error) return auth.error;
    try {
      await initDatabase();
    } catch {
      // Continue
    }

    const venueRes = await query(
      `SELECT
         v.id,
         v.name,
         v.city,
         v.address,
         v.open_hours,
         v.facilities,
         COUNT(r.id)::int AS total_rooms,
         COALESCE(SUM(r.total_capacity), 0)::int AS total_capacity
       FROM public.venues v
       LEFT JOIN public.rooms r ON r.venue_id = v.id
       GROUP BY v.id
       ORDER BY v.id ASC
       LIMIT 1`
    );

    const venue = venueRes.rows[0] || null;
    const roomsRes = venue
      ? await query(
          `SELECT id, venue_id, name, room_type, total_capacity,
                  weekday_price, weekday_surcharge, weekend_surcharge, holiday_surcharge,
                  vip_surcharge, sweetbox_surcharge
           FROM public.rooms
           WHERE venue_id = $1
           ORDER BY id ASC`,
          [venue.id]
        )
      : { rows: [] };

    return NextResponse.json({
      success: true,
      venue,
      rooms: roomsRes.rows,
    });
  } catch (error) {
    console.error("GET admin venue error:", error.message);
    return NextResponse.json(
      { success: false, error: "Gagal memuat profil lokasi: " + error.message },
      { status: 500 }
    );
  }
}

// PUT /api/admin/venue (Update Single Venue Profile)
export async function PUT(request) {
  try {
    const auth = await requireStaff(request, ["ADMIN"]);
    if (auth.error) return auth.error;

    const body = await request.json();
    const { id, name, city, address, openHours, facilities } = body;
    const operatorName = auth.user.name || "Administrator";

    if (!name || !city || !address) {
      return NextResponse.json(
        { success: false, error: "Nama lokasi, kota, dan alamat lengkap wajib diisi." },
        { status: 400 }
      );
    }

    const existingRes = id
      ? await query("SELECT * FROM public.venues WHERE id = $1 LIMIT 1", [Number(id)])
      : await query("SELECT * FROM public.venues ORDER BY id ASC LIMIT 1");
    if (existingRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: "Data lokasi utama belum ditemukan." }, { status: 404 });
    }
    const oldVenue = existingRes.rows[0];

    const facilitiesVal = Array.isArray(facilities)
      ? facilities.map((f) => String(f).trim()).filter(Boolean).join(", ")
      : String(facilities || oldVenue.facilities || "").trim();

    const updateRes = await query(
      `UPDATE public.venues
       SET name = $1,
           city = $2,
           address = $3,
           open_hours = $4,
           facilities = $5
       WHERE id = $6
       RETURNING *`,
      [
        String(name).trim(),
        String(city).trim(),
        String(address).trim(),
        String(openHours || oldVenue.open_hours || "08:00 - 22:00 WIB").trim(),
        facilitiesVal,
        oldVenue.id,
      ]
    );

    const updatedVenue = updateRes.rows[0];

    await query(
      `INSERT INTO public.audit_logs (table_name, record_id, action_type, old_values, new_values, changed_by)
       VALUES ('venues', $1, 'UPDATE', $2::jsonb, $3::jsonb, $4)`,
      [updatedVenue.id, JSON.stringify(oldVenue), JSON.stringify(updatedVenue), operatorName]
    );

    return NextResponse.json({ success: true, venue: updatedVenue });
  } catch (error) {
    console.error("PUT admin venue error:", error.message);
    return NextResponse.json(
      { success: false, error: "Gagal memperbarui profil lokasi: " + error.message },
      { status: 500 }
    );
  }
}

// POST /api/admin/venue (Create new Working Space Location + default Lantai 1)
export async function POST(request) {
  try {
    const auth = await requireStaff(request, ["ADMIN"]);
    if (auth.error) return auth.error;

    const body = await request.json();
    const { name, city, address, openHours, facilities } = body;
    const operatorName = auth.user.name || "Administrator";

    if (!name || !city || !address) {
      return NextResponse.json(
        { success: false, error: "Nama lokasi, kota, dan alamat lengkap wajib diisi." },
        { status: 400 }
      );
    }

    const facilitiesVal = Array.isArray(facilities)
      ? facilities.map((f) => String(f).trim()).filter(Boolean).join(", ")
      : String(facilities || "High Speed WiFi 1Gbps, Free Flow, Power Outlet, Musholla, Free Printing").trim();

    const insRes = await query(
      `INSERT INTO public.venues (name, city, address, open_hours, facilities)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [
        String(name).trim(),
        String(city).trim().toUpperCase(),
        String(address).trim(),
        String(openHours || "08:00 - 22:00 WIB").trim(),
        facilitiesVal,
      ]
    );
    const createdVenue = insRes.rows[0];

    await query(
      `INSERT INTO public.rooms (venue_id, name, room_type, floor_number, grid_cols, grid_rows, total_capacity)
       VALUES ($1, 'Lantai 1', 'FLOOR', 1, 10, 8, 0)`,
      [createdVenue.id]
    );

    await query(
      `INSERT INTO public.audit_logs (table_name, record_id, action_type, old_values, new_values, changed_by)
       VALUES ('venues', $1, 'INSERT', '{}'::jsonb, $2::jsonb, $3)`,
      [createdVenue.id, JSON.stringify(createdVenue), operatorName]
    );

    return NextResponse.json({ success: true, venue: createdVenue });
  } catch (error) {
    console.error("POST admin venue error:", error.message);
    return NextResponse.json(
      { success: false, error: "Gagal menambahkan lokasi: " + error.message },
      { status: 500 }
    );
  }
}
