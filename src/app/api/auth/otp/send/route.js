import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { initDatabase } from "@/lib/init-db";

async function ensureOtpTable() {
  if (globalThis.__emailOtpsTableReady) return;
  await query(`
    CREATE TABLE IF NOT EXISTS email_otps (
      id SERIAL PRIMARY KEY,
      email TEXT NOT NULL,
      code VARCHAR(6) NOT NULL,
      expires_at TIMESTAMPTZ NOT NULL,
      used BOOLEAN DEFAULT FALSE,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);
  globalThis.__emailOtpsTableReady = true;
}

async function sendOtpEmail(toEmail, code, userName) {
  // Support Resend HTTP API if RESEND_API_KEY is configured
  if (process.env.RESEND_API_KEY) {
    try {
      await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: process.env.OTP_FROM_EMAIL || "Cinépolos <no-reply@cinepolos.id>",
          to: [toEmail],
          subject: `Kode Verifikasi Cinépolos: ${code}`,
          html: `<p>Halo ${userName || "Pelanggan"},</p><p>Kode OTP verifikasi akun Cinépolos Anda adalah: <strong style="font-size:20px;letter-spacing:4px;">${code}</strong></p><p>Kode berlaku selama 5 menit.</p>`,
        }),
      });
      return { deliveredVia: "resend" };
    } catch (err) {
      console.error("Resend email error:", err.message);
    }
  }

  console.log(`[Cinépolos OTP] Kode verifikasi untuk ${toEmail}: ${code}`);
  return { deliveredVia: "dev" };
}

export async function POST(request) {
  try {
    const body = await request.json();
    const identifier = (body.email || body.phoneNumber || body.identifier || "").trim();
    const pin = (body.pin || body.password || "").trim();
    const purpose = body.purpose || "login";

    if (!identifier) {
      return NextResponse.json(
        { success: false, error: "Email atau nomor telepon wajib diisi." },
        { status: 400 }
      );
    }

    try {
      await initDatabase();
    } catch {
      // Ignore if already initialized
    }
    await ensureOtpTable();

    const userRes = await query(
      "SELECT id, name, phone_number, email, password_hash, role FROM users WHERE phone_number = $1 OR LOWER(email) = LOWER($1) LIMIT 1",
      [identifier]
    );

    if (userRes.rows.length === 0) {
      return NextResponse.json(
        { success: false, error: "Akun dengan email atau nomor telepon tersebut belum terdaftar." },
        { status: 404 }
      );
    }

    const user = userRes.rows[0];

    if (purpose === "login") {
      if (!pin) {
        return NextResponse.json(
          { success: false, error: "PIN wajib diisi." },
          { status: 400 }
        );
      }
      if (user.password_hash !== pin) {
        return NextResponse.json(
          { success: false, error: "PIN yang kamu masukkan salah." },
          { status: 401 }
        );
      }
    }

    if (!user.email) {
      return NextResponse.json(
        { success: false, error: "Akun ini belum memiliki alamat email untuk pengiriman OTP." },
        { status: 400 }
      );
    }

    const code = String(Math.floor(100000 + Math.random() * 900000));

    // Invalidate previous unused OTPs for this email
    await query("UPDATE email_otps SET used = TRUE WHERE LOWER(email) = LOWER($1) AND used = FALSE", [user.email]);

    await query(
      `INSERT INTO email_otps (email, code, expires_at)
       VALUES ($1, $2, NOW() + INTERVAL '5 minutes')`,
      [user.email, code]
    );

    const delivery = await sendOtpEmail(user.email, code, user.name);

    return NextResponse.json({
      success: true,
      email: user.email,
      expiresInSeconds: 300,
      ...(delivery.deliveredVia === "dev" ? { previewCode: code } : {}),
    });
  } catch (error) {
    console.error("Send OTP error:", error);
    return NextResponse.json(
      { success: false, error: "Gagal mengirim kode OTP: " + error.message },
      { status: 500 }
    );
  }
}
