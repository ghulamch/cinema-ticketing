import { NextResponse } from "next/server";
import { getPool, query } from "@/lib/db";
import { attachOtpProofCookie, attachSessionCookie } from "@/lib/session";

export async function POST(request) {
  const pool = getPool();
  if (!pool) {
    return NextResponse.json({ success: false, error: "Database connection pool is not configured." }, { status: 500 });
  }

  let client;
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

    client = await pool.connect();
    await client.query("BEGIN");

    const latestOtp = await client.query(
      `SELECT id, code, COALESCE(purpose, 'login') AS purpose, COALESCE(attempts, 0) AS attempts
       FROM email_otps
       WHERE LOWER(email) = LOWER($1)
         AND used = FALSE
         AND expires_at > NOW()
       ORDER BY id DESC
       LIMIT 1
       FOR UPDATE`,
      [email]
    );

    if (latestOtp.rows.length === 0) {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { success: false, error: "Kode OTP salah atau sudah kedaluwarsa." },
        { status: 400 }
      );
    }

    const row = latestOtp.rows[0];
    if (Number(row.attempts) >= 5) {
      await client.query("UPDATE email_otps SET used = TRUE WHERE id = $1", [row.id]);
      await client.query("COMMIT");
      return NextResponse.json(
        { success: false, error: "Terlalu banyak percobaan salah. Silakan minta kode OTP baru." },
        { status: 429 }
      );
    }

    if (row.code !== code) {
      const nextAttempts = Number(row.attempts) + 1;
      await client.query(
        "UPDATE email_otps SET attempts = $1, used = ($1 >= 5) WHERE id = $2",
        [nextAttempts, row.id]
      );
      await client.query("COMMIT");
      return NextResponse.json(
        {
          success: false,
          error:
            nextAttempts >= 5
              ? "Terlalu banyak percobaan salah. Silakan minta kode OTP baru."
              : "Kode OTP salah atau sudah kedaluwarsa.",
        },
        { status: nextAttempts >= 5 ? 429 : 400 }
      );
    }

    await client.query("UPDATE email_otps SET used = TRUE WHERE id = $1", [row.id]);
    await client.query("COMMIT");

    const userRes = await query(
      "SELECT id, name, phone_number, email, role, venue_id, city FROM public.users WHERE LOWER(email) = LOWER($1) LIMIT 1",
      [email]
    );

    if (userRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: "Akun tidak ditemukan." }, { status: 404 });
    }

    const user = userRes.rows[0];

    const resObj = NextResponse.json({
      success: true,
      user: {
        id: user.id,
        fullName: user.name,
        phoneNumber: user.phone_number,
        email: user.email,
        role: user.role,
        venueId: user.venue_id || null,
        cinemaId: user.venue_id || null,
        city: user.city || null,
      },
    });
    attachSessionCookie(resObj, user, request);
    if (row.purpose === "pin_change" || row.purpose === "forgot_pin") {
      attachOtpProofCookie(resObj, user.email, request);
    }
    return resObj;
  } catch (error) {
    if (client) await client.query("ROLLBACK").catch(() => {});
    console.error("Verify OTP error:", error);
    return NextResponse.json(
      { success: false, error: "Gagal memverifikasi kode OTP: " + error.message },
      { status: 500 }
    );
  } finally {
    if (client) client.release();
  }
}
