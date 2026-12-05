import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { hashSecret, verifySecret } from "@/lib/password";
import { attachSessionCookie } from "@/lib/session";
import { initDatabase } from "@/lib/init-db";

export async function POST(request) {
  try {
    const body = await request.json();
    const identifier = (body.email || body.phoneNumber || body.username || "").trim();
    const secret = (body.password || body.pin || "").trim();
    const portal = body.portal || "mtixx"; // "admin" or "mtixx"

    if (!identifier || !secret) {
      return NextResponse.json(
        { success: false, error: "Email / nomor telepon dan password / PIN wajib diisi." },
        { status: 400 }
      );
    }

    try {
      await initDatabase();
    } catch {
      // Ignore if initialized
    }

    const res = await query(
      "SELECT id, name, phone_number, email, password_hash, role, cinema_id FROM users WHERE phone_number = $1 OR LOWER(email) = LOWER($1)",
      [identifier]
    );

    if (res.rows.length === 0) {
      return NextResponse.json(
        { success: false, error: "Akun dengan email atau nomor telepon tersebut belum terdaftar." },
        { status: 404 }
      );
    }

    const user = res.rows[0];

    // If logging into admin portal, restrict to ADMIN, OFFICER, PETUGAS_BIOSKOP, PETUGAS_OUTLET
    const staffRoles = ["ADMIN", "OFFICER", "PETUGAS_BIOSKOP", "PETUGAS_OUTLET"];
    if (portal === "admin" && !staffRoles.includes(user.role)) {
      return NextResponse.json(
        { success: false, error: "Akses ditolak: Akun ini tidak memiliki hak akses manajemen Cinépolos." },
        { status: 403 }
      );
    }

    if (!verifySecret(secret, user.password_hash)) {
      return NextResponse.json(
        {
          success: false,
          error: user.role === "ADMIN" || portal === "admin"
            ? "Password yang kamu masukkan salah."
            : "PIN yang kamu masukkan salah.",
        },
        { status: 401 }
      );
    }

    // Auto-upgrade legacy plaintext/SHA-256 hash to scrypt on login
    if (!String(user.password_hash || "").startsWith("scrypt$")) {
      await query("UPDATE users SET password_hash = $1 WHERE id = $2", [
        hashSecret(secret),
        user.id,
      ]).catch(() => {});
    }

    const resObj = NextResponse.json({
      success: true,
      message: user.role === "ADMIN"
        ? "Berhasil masuk ke Portal Administrator Cinépolos!"
        : "Berhasil masuk ke Cinépolos!",
      user: {
        id: user.id,
        fullName: user.name,
        phoneNumber: user.phone_number,
        email: user.email,
        role: user.role,
        cinemaId: user.cinema_id || null,
      },
    });
    return attachSessionCookie(resObj, user);
  } catch (error) {
    console.error("Login API error:", error.message);
    return NextResponse.json(
      { success: false, error: error.message || "Gagal masuk." },
      { status: 500 }
    );
  }
}
