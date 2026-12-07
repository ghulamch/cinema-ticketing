import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { initDatabase } from "@/lib/init-db";
import { hashSecret } from "@/lib/password";
import { BRAND } from "@/lib/brand";

export async function POST(request) {
  try {
    const body = await request.json();
    const fullName = String(body.fullName || body.name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "").trim();
    const phoneNumber = String(body.phoneNumber || "").trim() || null;

    if (!fullName || !email || !password) {
      return NextResponse.json(
        { success: false, error: "Nama lengkap, email, dan password wajib diisi." },
        { status: 400 }
      );
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { success: false, error: "Format email tidak valid." },
        { status: 400 }
      );
    }

    if (
      password.length < 6 ||
      !/[A-Z]/.test(password) ||
      !/[0-9]/.test(password) ||
      !/[^A-Za-z0-9\s]/.test(password)
    ) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Password minimal 6 karakter dan harus mengandung minimal 1 huruf besar, 1 angka, dan 1 karakter spesial.",
        },
        { status: 400 }
      );
    }

    try {
      await initDatabase();
    } catch {
      // Continue if already initialized
    }

    const existing = await query(
      "SELECT id FROM public.users WHERE LOWER(email) = LOWER($1) LIMIT 1",
      [email]
    );
    if (existing.rows.length > 0) {
      return NextResponse.json(
        { success: false, error: "Email tersebut sudah terdaftar. Silakan login." },
        { status: 409 }
      );
    }

    const passwordHash = hashSecret(password);

    const res = await query(
      `INSERT INTO public.users (name, email, phone_number, password_hash, role)
       VALUES ($1, $2, $3, $4, 'USER')
       RETURNING id, name, phone_number, email, role, created_at`,
      [fullName, email, phoneNumber, passwordHash]
    );

    return NextResponse.json({
      success: true,
      message: `Akun ${BRAND.brandName} berhasil dibuat!`,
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
