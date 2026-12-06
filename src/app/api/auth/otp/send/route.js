import { NextResponse } from "next/server";
import crypto from "crypto";
import nodemailer from "nodemailer";
import { query } from "@/lib/db";
import { initDatabase } from "@/lib/init-db";
import { verifySecret } from "@/lib/password";
import { getSessionUser } from "@/lib/session";
import { BRAND, BRAND_EMAIL_DOMAIN, ACCENT_COLOR, PRIMARY_TEAL } from "@/lib/brand";

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function ensureOtpTable() {
  if (globalThis.__emailOtpsTableReadyV3) return;
  await query(`
    CREATE TABLE IF NOT EXISTS email_otps (
      id SERIAL PRIMARY KEY,
      email TEXT NOT NULL,
      code VARCHAR(6) NOT NULL,
      purpose VARCHAR(32) DEFAULT 'login',
      attempts INTEGER DEFAULT 0,
      expires_at TIMESTAMPTZ NOT NULL,
      used BOOLEAN DEFAULT FALSE,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);
  await query(`ALTER TABLE email_otps ADD COLUMN IF NOT EXISTS attempts INTEGER DEFAULT 0`);
  await query(`ALTER TABLE email_otps ADD COLUMN IF NOT EXISTS purpose VARCHAR(32) DEFAULT 'login'`);
  globalThis.__emailOtpsTableReadyV3 = true;
}

async function sendOtpEmail(toEmail, code, userName) {
  const safeName = escapeHtml(userName || "Pelanggan");
  const plainName = String(userName || "Pelanggan").replace(/[\r\n]+/g, " ").trim();
  const subject = `Kode Verifikasi Akun ${BRAND.brandName}`;
  const text = [
    `Halo ${plainName},`,
    "",
    `Kode verifikasi (OTP) akun ${BRAND.brandName} Anda adalah: ${code}`,
    "",
    "Kode ini berlaku selama 5 menit. Jangan bagikan kode ini kepada siapa pun.",
    "",
    "Jika Anda tidak merasa melakukan permintaan ini, abaikan email ini.",
    `- Tim ${BRAND.brandName}`,
  ].join("\n");

  const html = `<!DOCTYPE html>
<html lang="id">
<head><meta charset="utf-8" /><title>${subject}</title></head>
<body style="margin:0;padding:16px;background-color:#f8fafc;font-family:Arial,Helvetica,sans-serif;">
  <div style="max-width:440px;margin:0 auto;padding:24px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:16px;">
    <h2 style="margin:0 0 8px;color:${PRIMARY_TEAL};font-size:18px;">Verifikasi Akun ${escapeHtml(BRAND.brandPrefix)}<span style="color:${ACCENT_COLOR};">${escapeHtml(BRAND.brandAccent)}</span></h2>
    <p style="margin:0 0 16px;color:#475569;font-size:14px;line-height:1.5;">Halo ${safeName}, gunakan kode OTP berikut untuk memverifikasi akun Anda:</p>
    <div style="background:#f8fafc;border:1px dashed #cbd5e1;border-radius:12px;padding:16px;text-align:center;font-size:28px;font-weight:800;letter-spacing:6px;color:#0f172a;">
      ${code}
    </div>
    <p style="margin:16px 0 0;color:#64748b;font-size:12px;line-height:1.5;">Kode ini berlaku selama 5 menit. Jangan bagikan kode ini kepada siapa pun.</p>
  </div>
</body>
</html>`;

  // 1. Primary: SMTP via Nodemailer
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
    const port = Number(process.env.SMTP_PORT || 587);
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: process.env.SMTP_SECURE === "true" || port === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });

    const smtpUser = String(process.env.SMTP_USER || "").trim();
    const isGmailSmtp = String(process.env.SMTP_HOST || "").toLowerCase().includes("gmail");
    const configuredFrom = process.env.SMTP_FROM || process.env.OTP_FROM_EMAIL;
    const fromAddress = isGmailSmtp || !configuredFrom ? `"${BRAND.brandName}" <${smtpUser}>` : configuredFrom;
    const senderDomain = smtpUser.includes("@") ? smtpUser.split("@")[1] : BRAND_EMAIL_DOMAIN;

    await transporter.sendMail({
      from: fromAddress,
      sender: smtpUser,
      replyTo: smtpUser,
      to: toEmail,
      subject,
      text,
      html,
      messageId: `<otp-${Date.now()}-${crypto.randomInt(1000, 9999)}@${senderDomain}>`,
    });
    return { deliveredVia: "smtp" };
  }

  // 2. Optional: Resend HTTP API
  if (process.env.RESEND_API_KEY) {
    try {
      await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: process.env.OTP_FROM_EMAIL || `${BRAND.brandName} <no-reply@${BRAND_EMAIL_DOMAIN}>`,
          to: [toEmail],
          subject,
          text,
          html,
        }),
      });
      return { deliveredVia: "resend" };
    } catch (err) {
      console.error("Resend email error:", err.message);
    }
  }

  console.log(`[${BRAND.brandName} OTP] Kode verifikasi untuk ${toEmail}: ${code}`);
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
      "SELECT id, name, phone_number, email, password_hash, role, created_at FROM users WHERE phone_number = $1 OR LOWER(email) = LOWER($1) LIMIT 1",
      [identifier]
    );

    if (userRes.rows.length === 0) {
      return NextResponse.json(
        { success: false, error: "Akun dengan email atau nomor telepon tersebut belum terdaftar." },
        { status: 404 }
      );
    }

    const user = userRes.rows[0];

    const staffRoles = ["ADMIN", "OFFICER", "PETUGAS_BIOSKOP", "PETUGAS_OUTLET"];
    if (purpose === "pin_change") {
      const sessionUser = await getSessionUser(request);
      if (!sessionUser || sessionUser.id !== Number(user.id)) {
        return NextResponse.json(
          { success: false, error: "Autentikasi diperlukan untuk mengubah PIN." },
          { status: 401 }
        );
      }
    } else if (purpose === "login") {
      if (staffRoles.includes(user.role)) {
        return NextResponse.json(
          { success: false, error: "Akun petugas silakan masuk melalui portal admin." },
          { status: 403 }
        );
      }
      if (!pin) {
        return NextResponse.json(
          { success: false, error: "PIN wajib diisi." },
          { status: 400 }
        );
      }
      if (!verifySecret(pin, user.password_hash)) {
        return NextResponse.json(
          { success: false, error: "PIN yang kamu masukkan salah." },
          { status: 401 }
        );
      }
    } else if (purpose === "forgot_pin") {
      if (staffRoles.includes(user.role)) {
        return NextResponse.json(
          { success: false, error: "Akun petugas silakan hubungi administrator untuk reset password." },
          { status: 403 }
        );
      }
    } else if (purpose === "register" || purpose === "resend") {
      if (staffRoles.includes(user.role)) {
        return NextResponse.json({ success: false, error: "Akses ditolak." }, { status: 403 });
      }
      const createdAtMs = user.created_at ? new Date(user.created_at).getTime() : 0;
      const isFreshAccount = createdAtMs > 0 && Date.now() - createdAtMs <= 15 * 60 * 1000;
      if (!isFreshAccount) {
        const sessionUser = await getSessionUser(request);
        const hasSession = sessionUser && sessionUser.id === Number(user.id);
        const hasValidPin = pin && verifySecret(pin, user.password_hash);
        if (!hasSession && !hasValidPin) {
          return NextResponse.json(
            { success: false, error: "Verifikasi PIN atau sesi login diperlukan untuk mengirim ulang OTP." },
            { status: 401 }
          );
        }
      }
    } else {
      return NextResponse.json({ success: false, error: "Tujuan OTP tidak valid." }, { status: 400 });
    }

    if (!user.email) {
      return NextResponse.json(
        { success: false, error: "Akun ini belum memiliki alamat email untuk pengiriman OTP." },
        { status: 400 }
      );
    }

    const rateRes = await query(
      "SELECT COUNT(*)::int AS cnt FROM email_otps WHERE LOWER(email) = LOWER($1) AND created_at > NOW() - INTERVAL '10 minutes'",
      [user.email]
    );
    if ((rateRes.rows[0]?.cnt || 0) >= 5) {
      return NextResponse.json(
        { success: false, error: "Terlalu banyak permintaan OTP. Coba lagi dalam beberapa menit." },
        { status: 429 }
      );
    }

    const code = String(crypto.randomInt(100000, 1000000));

    // Invalidate previous unused OTPs for this email
    await query("UPDATE email_otps SET used = TRUE WHERE LOWER(email) = LOWER($1) AND used = FALSE", [user.email]);

    await query(
      `INSERT INTO email_otps (email, code, purpose, expires_at)
       VALUES ($1, $2, $3, NOW() + INTERVAL '5 minutes')`,
      [user.email, code, purpose]
    );

    const delivery = await sendOtpEmail(user.email, code, user.name);

    return NextResponse.json({
      success: true,
      email: user.email,
      expiresInSeconds: 300,
      ...(delivery.deliveredVia === "dev" && process.env.NODE_ENV !== "production" ? { previewCode: code } : {}),
    });
  } catch (error) {
    console.error("Send OTP error:", error);
    return NextResponse.json(
      { success: false, error: "Gagal mengirim kode OTP: " + error.message },
      { status: 500 }
    );
  }
}
