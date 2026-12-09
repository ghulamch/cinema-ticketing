import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { requireAuth } from "@/lib/session";
import { ensurePointsSchema } from "@/lib/points";

async function ensureProfileColumns() {
  if (globalThis.__userProfileColumnsReady) return;
  await query(`
    ALTER TABLE users
      ADD COLUMN IF NOT EXISTS gender VARCHAR(20),
      ADD COLUMN IF NOT EXISTS birth_date DATE,
      ADD COLUMN IF NOT EXISTS address TEXT,
      ADD COLUMN IF NOT EXISTS province VARCHAR(100),
      ADD COLUMN IF NOT EXISTS city VARCHAR(100)
  `);
  globalThis.__userProfileColumnsReady = true;
}

export async function GET(request) {
  try {
    const { user, error } = await requireAuth(request);
    if (error) return error;

    await ensureProfileColumns();
    await ensurePointsSchema();
    const res = await query(
      `SELECT id, name, phone_number, email, role, venue_id, gender, TO_CHAR(birth_date, 'YYYY-MM-DD') AS birth_date, address, province, city, COALESCE(points_balance, 0)::int AS points_balance
       FROM users WHERE id = $1 LIMIT 1`,
      [user.id]
    );
    if (res.rows.length === 0) {
      return NextResponse.json({ success: false, error: "Pengguna tidak ditemukan." }, { status: 404 });
    }
    return NextResponse.json({ success: true, profile: res.rows[0] });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PUT(request) {
  try {
    const { user, error } = await requireAuth(request);
    if (error) return error;

    await ensureProfileColumns();
    const body = await request.json();
    const { fullName, email, gender, birthDate, address, province, city } = body;

    if (!fullName?.trim()) {
      return NextResponse.json(
        { success: false, error: "Nama panjang wajib diisi." },
        { status: 400 }
      );
    }

    const cleanEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
    if (cleanEmail) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return NextResponse.json(
          { success: false, error: "Format email tidak valid." },
          { status: 400 }
        );
      }
      const dupRes = await query(
        "SELECT id FROM users WHERE LOWER(email) = LOWER($1) AND id <> $2 LIMIT 1",
        [cleanEmail, user.id]
      );
      if (dupRes.rows.length > 0) {
        return NextResponse.json(
          { success: false, error: "Email tersebut sudah digunakan oleh akun lain." },
          { status: 409 }
        );
      }
    }

    const res = await query(
      `UPDATE users
       SET name = $1,
           email = COALESCE(NULLIF($2, ''), email),
           gender = $3,
           birth_date = NULLIF($4, '')::date,
           address = $5,
           province = $6,
           city = $7
       WHERE id = $8
       RETURNING id, name, phone_number, email, role, gender, TO_CHAR(birth_date, 'YYYY-MM-DD') AS birth_date, address, province, city, COALESCE(points_balance, 0)::int AS points_balance`,
      [
        fullName.trim(),
        cleanEmail,
        gender || "Pria",
        birthDate || "",
        (address || "").trim(),
        province || "",
        city || "",
        user.id,
      ]
    );

    if (res.rows.length === 0) {
      return NextResponse.json({ success: false, error: "Pengguna tidak ditemukan." }, { status: 404 });
    }

    const u = res.rows[0];
    return NextResponse.json({
      success: true,
      user: {
        id: u.id,
        fullName: u.name,
        phoneNumber: u.phone_number,
        email: u.email,
        role: u.role,
        gender: u.gender,
        birthDate: u.birth_date,
        address: u.address,
        province: u.province,
        city: u.city,
        pointsBalance: Number(u.points_balance || 0),
      },
    });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
