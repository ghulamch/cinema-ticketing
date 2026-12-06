import fs from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import crypto from "crypto";
import nodemailer from "nodemailer";
import { query } from "@/lib/db";
import { initDatabase } from "@/lib/init-db";
import { verifySecret } from "@/lib/password";
import { getSessionUser } from "@/lib/session";
import { BRAND, BRAND_EMAIL_DOMAIN, ACCENT_COLOR, PRIMARY_TEAL, getFooterBrandDisplay } from "@/lib/brand";

const BRAND_PATH = path.join(process.cwd(), "src", "config", "brand.json");

async function getLiveBrandConfig() {
  try {
    const raw = await fs.readFile(BRAND_PATH, "utf-8");
    return { ...BRAND, ...JSON.parse(raw) };
  } catch {
    return BRAND;
  }
}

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
  const liveBrand = await getLiveBrandConfig();
  const footer = getFooterBrandDisplay(liveBrand);
  const brandName = footer.brandName || BRAND.brandName || "Cinémora";
  const primaryColor = liveBrand.primaryTeal || PRIMARY_TEAL || "#0B1F44";
  const accentColor = liveBrand.accentColor || ACCENT_COLOR || "#B87355";

  const safeName = escapeHtml(userName || "Pelanggan");
  const plainName = String(userName || "Pelanggan").replace(/[\r\n]+/g, " ").trim();
  const subject = `Kode Verifikasi Masuk ${brandName}`;
  const preheader = `Gunakan kode ${code} untuk masuk ke akun ${brandName} Anda. Berlaku 5 menit.`;

  const text = [
    `Halo ${plainName},`,
    "",
    `Kami menerima permintaan verifikasi masuk ke akun ${brandName} Anda.`,
    "",
    `Kode Verifikasi Anda: ${code}`,
    "",
    "Kode ini berlaku selama 5 menit.",
    `Demi keamanan akun, jangan bagikan kode ini kepada siapa pun termasuk pihak ${brandName}.`,
    "",
    "Jika Anda tidak merasa melakukan permintaan ini, silakan abaikan email ini.",
    "",
    `Salam hangat,`,
    `Tim ${brandName}`,
    `${footer.hotlineLabel}: ${footer.hotline} | ${footer.email}`,
    `${footer.copyright}`,
  ].join("\n");

  const html = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1e293b;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeHtml(preheader)}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f8fafc;padding:28px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:500px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:14px;overflow:hidden;">
          <tr>
            <td style="padding:20px 28px;border-bottom:3px solid ${accentColor};background-color:#ffffff;">
              <span style="font-size:20px;font-weight:700;letter-spacing:-0.3px;color:${primaryColor};">${escapeHtml(footer.brandPrefix)}</span><span style="font-size:20px;font-weight:700;letter-spacing:-0.3px;color:${accentColor};">${escapeHtml(footer.brandAccent)}</span>
            </td>
          </tr>
          <tr>
            <td style="padding:26px 28px 22px 28px;">
              <p style="margin:0 0 12px 0;font-size:15px;font-weight:600;color:#0f172a;">Halo ${safeName},</p>
              <p style="margin:0 0 20px 0;font-size:14px;line-height:1.6;color:#475569;">
                Kami menerima permintaan verifikasi masuk ke akun <strong>${escapeHtml(brandName)}</strong> Anda. Masukkan 6 digit kode berikut pada halaman verifikasi:
              </p>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td align="center" style="background-color:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;padding:16px 12px;">
                    <span style="font-family:'Courier New',Courier,monospace;font-size:28px;font-weight:700;letter-spacing:6px;color:${primaryColor};">${code}</span>
                  </td>
                </tr>
              </table>
              <p style="margin:18px 0 0 0;font-size:13px;line-height:1.6;color:#64748b;">
                Kode ini berlaku selama <strong>5 menit</strong>. Demi keamanan akun Anda, jangan bagikan kode ini kepada siapa pun termasuk pihak ${escapeHtml(brandName)}.
              </p>
              <p style="margin:10px 0 0 0;font-size:12px;line-height:1.5;color:#94a3b8;">
                Jika Anda tidak merasa melakukan permintaan ini, Anda dapat mengabaikan email ini dengan aman.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 28px;background-color:#f8fafc;border-top:1px solid #e2e8f0;font-size:11px;line-height:1.6;color:#64748b;">
              <div style="font-weight:600;color:#334155;">${escapeHtml(brandName)}</div>
              <div>${escapeHtml(footer.hotlineLabel)}: ${escapeHtml(footer.hotline)} &bull; ${escapeHtml(footer.email)}</div>
              <div style="color:#94a3b8;margin-top:2px;">${escapeHtml(footer.copyright)}</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const uniqueRef = `otp-${Date.now()}-${crypto.randomInt(100000, 999999)}`;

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
    const configuredFrom = String(process.env.SMTP_FROM || process.env.OTP_FROM_EMAIL || "").trim();
    const senderDomain = smtpUser.includes("@") ? smtpUser.split("@")[1] : BRAND_EMAIL_DOMAIN;

    // Structured { name, address } ensures RFC 2047 UTF-8 encoding for non-ASCII brand names (e.g. Cinémora)
    const fromOption =
      isGmailSmtp || !configuredFrom
        ? { name: brandName, address: smtpUser }
        : configuredFrom;

    await transporter.sendMail({
      from: fromOption,
      sender: smtpUser,
      replyTo: isGmailSmtp ? smtpUser : footer.email || smtpUser,
      to: toEmail,
      subject,
      text,
      html,
      headers: {
        "Auto-Submitted": "auto-generated",
        "X-Auto-Response-Suppress": "All",
        "X-Entity-Ref-ID": uniqueRef,
      },
      messageId: `<${uniqueRef}@${senderDomain}>`,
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
          from: process.env.OTP_FROM_EMAIL || `${brandName} <no-reply@${BRAND_EMAIL_DOMAIN}>`,
          reply_to: footer.email || undefined,
          to: [toEmail],
          subject,
          text,
          html,
          headers: {
            "Auto-Submitted": "auto-generated",
            "X-Entity-Ref-ID": uniqueRef,
          },
        }),
      });
      return { deliveredVia: "resend" };
    } catch (err) {
      console.error("Resend email error:", err.message);
    }
  }

  console.log(`[${brandName} OTP] Kode verifikasi untuk ${toEmail}: ${code}`);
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
