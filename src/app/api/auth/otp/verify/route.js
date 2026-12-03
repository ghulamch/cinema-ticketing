import { NextResponse } from "next/server";
import { query } from "@/lib/db";

export async function POST(request) {
  try {
    const body = await request.json();
    const email = (body.email || "").trim();
    const code = (body.code || "").trim();

    if (!email || code.length !== 6) {
      return NextResponse.json(
        { success: false, error: "Masukkan 6 digit kode verifikasi yang dikirim ke email." },
        { status: 400 }
      );
    }

    const otpRes = await query(
      `SELECT id
       FROM email_otps
       WHERE LOWER(email) = LOWER($1)
         AND code = $2
         AND used = FALSE
         AND expires_at > NOW()
       ORDER BY id DESC
       LIMIT 1`,
      [email, code]
    );

    if (otpRes.rows.length === 0) {
      return NextResponse.json(
        { success: false, error: "Kode OTP salah atau sudah kedaluwarsa." },
        { status: 400 }
      );
    }

    await query("UPDATE email_otps SET used = TRUE WHERE id = $1", [otpRes.rows[0].id]);

    const userRes = await query(
      "SELECT id, name, phone_number, email, role, cinema_id, city FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1",
      [email]
    );

    if (userRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: "Akun tidak ditemukan." }, { status: 404 });
    }

    const user = userRes.rows[0];

    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        fullName: user.name,
        phoneNumber: user.phone_number,
        email: user.email,
        role: user.role,
        cinemaId: user.cinema_id || null,
        city: user.city || null,
      },
    });
  } catch (error) {
    console.error("Verify OTP error:", error);
    return NextResponse.json(
      { success: false, error: "Gagal memverifikasi kode OTP: " + error.message },
      { status: 500 }
    );
  }
}
