import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { requireAuth } from "@/lib/session";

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
    const res = await query(
      `SELECT id, name, phone_number, email, gender, TO_CHAR(birth_date, 'YYYY-MM-DD') AS birth_date, address, province, city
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
    const { fullName, gender, birthDate, address, province, city } = body;

    if (!fullName?.trim()) {
      return NextResponse.json(
        { success: false, error: "Nama panjang wajib diisi." },
        { status: 400 }
      );
    }

    const res = await query(
      `UPDATE users
       SET name = $1,
           gender = $2,
           birth_date = NULLIF($3, '')::date,
           address = $4,
           province = $5,
           city = $6
       WHERE id = $7
       RETURNING id, name, phone_number, email, role, gender, TO_CHAR(birth_date, 'YYYY-MM-DD') AS birth_date, address, province, city`,
      [
        fullName.trim(),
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
      },
    });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
