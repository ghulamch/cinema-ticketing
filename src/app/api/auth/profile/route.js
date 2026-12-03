import { NextResponse } from "next/server";
import { query } from "@/lib/db";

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
    await ensureProfileColumns();
    const { searchParams } = new URL(request.url);
    const userId = Number(searchParams.get("userId"));
    if (!userId) {
      return NextResponse.json({ success: false, error: "userId wajib diisi." }, { status: 400 });
    }
    const res = await query(
      `SELECT id, name, phone_number, email, gender, TO_CHAR(birth_date, 'YYYY-MM-DD') AS birth_date, address, province, city
       FROM users WHERE id = $1 LIMIT 1`,
      [userId]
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
    await ensureProfileColumns();
    const body = await request.json();
    const { userId, fullName, email, gender, birthDate, address, province, city } = body;

    if (!userId || !fullName?.trim()) {
      return NextResponse.json(
        { success: false, error: "userId dan nama panjang wajib diisi." },
        { status: 400 }
      );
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
       RETURNING id, name, phone_number, email, role, gender, TO_CHAR(birth_date, 'YYYY-MM-DD') AS birth_date, address, province, city`,
      [
        fullName.trim(),
        (email || "").trim(),
        gender || "Pria",
        birthDate || "",
        (address || "").trim(),
        province || "",
        city || "",
        Number(userId),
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
