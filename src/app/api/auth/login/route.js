import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { hashSecret, verifySecret } from "@/lib/password";
import { attachSessionCookie } from "@/lib/session";
import { initDatabase } from "@/lib/init-db";
import { ensurePointsSchema } from "@/lib/points";
import { BRAND } from "@/lib/brand";

async function ensureLoginAttemptsTable() {
  if (globalThis.__loginAttemptsTableReady) return;
  await query(`
    CREATE TABLE IF NOT EXISTS login_attempts (
      identifier_key TEXT PRIMARY KEY,
      failed_count INTEGER DEFAULT 0,
      locked_until TIMESTAMPTZ,
      updated_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);
  globalThis.__loginAttemptsTableReady = true;
}

export async function POST(request) {
  try {
    const body = await request.json();
    const email = (body.email || body.username || "").trim().toLowerCase();
    const password = (body.password || "").trim();
    const portal = body.portal || "mtixx";

    if (!email || !password) {
      return NextResponse.json(
        { success: false, error: "Email dan password wajib diisi." },
        { status: 400 }
      );
    }

    try {
      await initDatabase();
    } catch {
      // Ignore if initialized
    }

    await ensureLoginAttemptsTable();
    const rateKey = `${portal}:${email}`;
    const lockRes = await query(
      "SELECT failed_count, locked_until FROM login_attempts WHERE identifier_key = $1 LIMIT 1",
      [rateKey]
    );
    if (lockRes.rows.length > 0 && lockRes.rows[0].locked_until) {
      const lockedUntil = new Date(lockRes.rows[0].locked_until);
      if (lockedUntil.getTime() > Date.now()) {
        const minsLeft = Math.max(1, Math.ceil((lockedUntil.getTime() - Date.now()) / 60000));
        return NextResponse.json(
          {
            success: false,
            error: `Terlalu banyak percobaan login gagal. Coba lagi dalam ${minsLeft} menit.`,
          },
          { status: 429 }
        );
      }
    }

    await ensurePointsSchema();
    const res = await query(
      "SELECT id, name, phone_number, email, password_hash, role, venue_id, COALESCE(points_balance, 0)::int AS points_balance FROM public.users WHERE LOWER(email) = LOWER($1) LIMIT 1",
      [email]
    );

    if (res.rows.length === 0) {
      return NextResponse.json(
        { success: false, error: "Akun dengan email tersebut belum terdaftar." },
        { status: 404 }
      );
    }

    const user = res.rows[0];

    // If logging into admin portal, restrict to ADMIN, OFFICER, KASIR
    const staffRoles = ["ADMIN", "OFFICER", "KASIR"];
    if (portal === "admin" && !staffRoles.includes(user.role)) {
      return NextResponse.json(
        { success: false, error: `Akses ditolak: Akun ini tidak memiliki hak akses manajemen ${BRAND.brandName}.` },
        { status: 403 }
      );
    }

    if (!verifySecret(password, user.password_hash)) {
      const failRes = await query(
        `INSERT INTO login_attempts (identifier_key, failed_count, locked_until, updated_at)
         VALUES ($1, 1, NULL, NOW())
         ON CONFLICT (identifier_key) DO UPDATE SET
           failed_count = CASE
             WHEN login_attempts.locked_until IS NOT NULL AND login_attempts.locked_until <= NOW() THEN 1
             ELSE login_attempts.failed_count + 1
           END,
           locked_until = CASE
             WHEN (
               CASE
                 WHEN login_attempts.locked_until IS NOT NULL AND login_attempts.locked_until <= NOW() THEN 1
                 ELSE login_attempts.failed_count + 1
               END
             ) >= 5 THEN NOW() + INTERVAL '15 minutes'
             ELSE NULL
           END,
           updated_at = NOW()
         RETURNING failed_count`,
        [rateKey]
      );
      const count = failRes.rows[0]?.failed_count || 1;
      if (count >= 5) {
        return NextResponse.json(
          {
            success: false,
            error: "Terlalu banyak percobaan login gagal. Akun dikunci sementara selama 15 menit.",
          },
          { status: 429 }
        );
      }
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

    // Clear failed login counter on success
    await query("DELETE FROM login_attempts WHERE identifier_key = $1", [rateKey]).catch(() => {});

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
        ? `Berhasil masuk ke Portal Administrator ${BRAND.brandName}!`
        : `Berhasil masuk ke ${BRAND.brandName}!`,
      user: {
        id: user.id,
        fullName: user.name,
        phoneNumber: user.phone_number,
        email: user.email,
        role: user.role,
        venueId: user.venue_id || null,
        cinemaId: user.venue_id || null,
        pointsBalance: Number(user.points_balance || 0),
      },
    });
    return attachSessionCookie(resObj, user, request);
  } catch (error) {
    console.error("Login API error:", error.message);
    return NextResponse.json(
      { success: false, error: error.message || "Gagal masuk." },
      { status: 500 }
    );
  }
}
