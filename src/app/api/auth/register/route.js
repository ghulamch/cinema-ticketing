import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { initDatabase } from "@/lib/init-db";
import { hashSecret } from "@/lib/password";

export async function POST(request) {
  try {
    const body = await request.json();
    const { fullName, phoneNumber, email, pin, gender, birthDate } = body;

    if (!fullName || !phoneNumber || !email) {
      return NextResponse.json(
        { success: false, error: "Nama panjang, nomor telepon, dan email wajib diisi." },
        { status: 400 }
      );
    }

    const cleanPin = String(pin || "").trim();
    if (!/^\d{6}$/.test(cleanPin)) {
      return NextResponse.json(
        { success: false, error: "PIN wajib terdiri dari 6 digit angka." },
        { status: 400 }
      );
    }

    // Auto-init DB if needed
    try {
      await initDatabase();
    } catch {
      // Continue if already initialized
    }

    // Check if phone number or email already registered
    const existing = await query(
      "SELECT id FROM users WHERE phone_number = $1 OR LOWER(email) = LOWER($2) LIMIT 1",
      [phoneNumber, email]
    );
    if (existing.rows.length > 0) {
      return NextResponse.json(
        { success: false, error: "Nomor telepon atau email sudah terdaftar." },
        { status: 409 }
      );
    }

    const hashedPin = hashSecret(cleanPin);

    // Insert new user matching table users schema (name, email, phone_number, password_hash, role)
    const res = await query(
      `INSERT INTO users (name, email, phone_number, password_hash, role)
       VALUES ($1, $2, $3, $4, 'USER')
       RETURNING id, name, phone_number, email, role, created_at`,
      [fullName, email, phoneNumber, hashedPin]
    );

    return NextResponse.json({
      success: true,
      message: "Akun m.tixx berhasil dibuat!",
      user: res.rows[0],
    });
  } catch (error) {
    console.error("Register API error:", error.message);
    return NextResponse.json(
      { success: false, error: error.message || "Gagal membuat akun." },
      { status: 500 }
    );
  }
}
