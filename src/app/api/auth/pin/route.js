import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { hashSecret } from "@/lib/password";

export async function PUT(request) {
  try {
    const body = await request.json();
    const userId = body.userId;
    const email = (body.email || "").trim();
    const newPin = (body.newPin || "").trim();

    if (!userId || !email) {
      return NextResponse.json(
        { success: false, error: "Data pengguna tidak valid." },
        { status: 400 }
      );
    }

    if (!/^\d{6}$/.test(newPin)) {
      return NextResponse.json(
        { success: false, error: "PIN baru harus terdiri dari 6 digit angka." },
        { status: 400 }
      );
    }

    const hashedPin = hashSecret(newPin);
    const res = await query(
      "UPDATE users SET password_hash = $1 WHERE id = $2 AND LOWER(email) = LOWER($3) RETURNING id",
      [hashedPin, userId, email]
    );

    if (res.rows.length === 0) {
      return NextResponse.json(
        { success: false, error: "Akun tidak ditemukan." },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Update PIN error:", error);
    return NextResponse.json(
      { success: false, error: "Gagal memperbarui PIN: " + error.message },
      { status: 500 }
    );
  }
}
