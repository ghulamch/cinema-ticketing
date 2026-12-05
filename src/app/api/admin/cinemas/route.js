import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { initDatabase } from "@/lib/init-db";
import { requireStaff } from "@/lib/session";

// GET /api/admin/cinemas
export async function GET(request) {
  try {
    const auth = await requireStaff(request);
    if (auth.error) return auth.error;
    try {
      await initDatabase();
    } catch {
      // Continue
    }

    const isMaster = auth.user.role === "ADMIN";
    const res = isMaster
      ? await query(`
          SELECT 
            c.id,
            c.name,
            c.city,
            c.address,
            COUNT(s.id) AS total_studios,
            COALESCE(SUM(s.total_capacity), 0) AS total_capacity
          FROM cinemas c
          LEFT JOIN studios s ON s.cinema_id = c.id
          GROUP BY c.id
          ORDER BY c.id ASC
        `)
      : await query(
          `SELECT 
             c.id,
             c.name,
             c.city,
             c.address,
             COUNT(s.id) AS total_studios,
             COALESCE(SUM(s.total_capacity), 0) AS total_capacity
           FROM cinemas c
           LEFT JOIN studios s ON s.cinema_id = c.id
           WHERE c.id = $1
           GROUP BY c.id
           ORDER BY c.id ASC`,
          [Number(auth.user.cinemaId || 0)]
        );

    return NextResponse.json({ success: true, cinemas: res.rows });
  } catch (error) {
    console.error("GET cinemas error:", error.message);
    return NextResponse.json(
      { success: false, error: "Gagal memuat data bioskop: " + error.message },
      { status: 500 }
    );
  }
}

// POST /api/admin/cinemas (Tambah Cabang Bioskop Baru oleh Admin)
export async function POST(request) {
  try {
    const auth = await requireStaff(request, ["ADMIN"]);
    if (auth.error) return auth.error;

    const body = await request.json();
    const { name, city, address } = body;
    const operatorName = auth.user.name || "Superadmin";

    if (!name || !city) {
      return NextResponse.json(
        { success: false, error: "Nama bioskop dan kota wajib diisi." },
        { status: 400 }
      );
    }

    // Insert cinema
    const cinemaRes = await query(
      `INSERT INTO cinemas (name, city, address)
       VALUES ($1, $2, $3)
       RETURNING id, name, city, address`,
      [name, city, address || `Kawasan Pusat Perbelanjaan ${city}`]
    );

    const newCinema = cinemaRes.rows[0];

    // Auto-create standard studios for the new branch
    const std1 = await query(
      `INSERT INTO studios (cinema_id, name, studio_type, total_capacity)
       VALUES ($1, 'Studio 1 Polos', 'REGULAR', 64) RETURNING id`,
      [newCinema.id]
    );
    const std2 = await query(
      `INSERT INTO studios (cinema_id, name, studio_type, total_capacity)
       VALUES ($1, 'Macro POLOS Studio', 'MACRO_POLOS', 64) RETURNING id`,
      [newCinema.id]
    );
    const std3 = await query(
      `INSERT INTO studios (cinema_id, name, studio_type, total_capacity)
       VALUES ($1, 'Cinépolos VIPolos Studio', 'VIPOLOS', 32) RETURNING id`,
      [newCinema.id]
    );

    // Seed seats for the new studios
    const studioIds = [std1.rows[0].id, std2.rows[0].id, std3.rows[0].id];
    const rows = ["A", "B", "C", "D", "E", "F", "G", "H"];
    for (const sId of studioIds) {
      for (const r of rows) {
        for (let num = 1; num <= 8; num++) {
          await query(
            `INSERT INTO seats (studio_id, row_label, seat_number, seat_tier, price_multiplier)
             VALUES ($1, $2, $3, 'STANDARD', 1.00)
             ON CONFLICT DO NOTHING`,
            [sId, r, num]
          );
        }
      }
    }

    // Log to audit_logs
    await query(
      `INSERT INTO audit_logs (table_name, record_id, action_type, old_values, new_values, changed_by)
       VALUES ('cinemas', $1, 'CINEMA_CREATED', '{}'::jsonb, $2, $3)`,
      [
        newCinema.id,
        JSON.stringify({ name: newCinema.name, city: newCinema.city }),
        operatorName || "Administrator Utama",
      ]
    );

    return NextResponse.json(
      {
        success: true,
        message: `Cabang bioskop "${newCinema.name}" berhasil ditambahkan beserta 3 studio standar.`,
        cinema: newCinema,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST cinema error:", error.message);
    return NextResponse.json(
      { success: false, error: "Gagal menambahkan bioskop: " + error.message },
      { status: 500 }
    );
  }
}
