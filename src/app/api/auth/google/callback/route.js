import crypto from "crypto";
import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { hashSecret } from "@/lib/password";
import { attachSessionCookie } from "@/lib/session";
import { initDatabase } from "@/lib/init-db";
import { ensurePointsSchema } from "@/lib/points";

const GOOGLE_STATE_COOKIE = "titikfokus_google_state";

function safeNextPath(raw) {
  const val = String(raw || "").trim();
  if (!val || !val.startsWith("/") || val.startsWith("//") || val.startsWith("/admin")) {
    return "/";
  }
  return val;
}

function getRequestOrigin(request) {
  const { origin } = new URL(request.url);
  const fwdHost = request.headers.get("x-forwarded-host") || request.headers.get("host");
  const fwdProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  if (fwdHost) {
    const proto = fwdProto || (fwdHost.startsWith("localhost") || fwdHost.startsWith("127.0.0.1") ? "http" : "https");
    return `${proto}://${fwdHost}`.replace(/\/+$/, "");
  }
  return origin.replace(/\/+$/, "");
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const origin = getRequestOrigin(request);
  const code = searchParams.get("code");
  const stateParam = searchParams.get("state");
  const oauthError = searchParams.get("error");

  const clearState = (res) => {
    res.cookies.set(GOOGLE_STATE_COOKIE, "", { path: "/", maxAge: 0 });
    return res;
  };

  if (oauthError) {
    return clearState(NextResponse.redirect(new URL("/login?error=google_cancelled", origin)));
  }

  const clientId = String(process.env.GOOGLE_CLIENT_ID || "").trim();
  const clientSecret = String(process.env.GOOGLE_CLIENT_SECRET || "").trim();
  if (!clientId || !clientSecret) {
    return clearState(NextResponse.redirect(new URL("/login?error=google_not_configured", origin)));
  }

  const expectedNonce = request.cookies.get(GOOGLE_STATE_COOKIE)?.value || "";
  let parsedState = null;
  try {
    parsedState = JSON.parse(Buffer.from(String(stateParam || ""), "base64url").toString("utf8"));
  } catch {
    parsedState = null;
  }

  if (
    !code ||
    !expectedNonce ||
    !parsedState?.nonce ||
    String(parsedState.nonce).length !== expectedNonce.length ||
    !crypto.timingSafeEqual(Buffer.from(String(parsedState.nonce)), Buffer.from(expectedNonce))
  ) {
    return clearState(NextResponse.redirect(new URL("/login?error=google_state_invalid", origin)));
  }

  const nextPath = safeNextPath(parsedState.next);
  const redirectUri = `${origin}/api/auth/google/callback`;

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    const tokenData = await tokenRes.json().catch(() => null);
    if (!tokenRes.ok || !tokenData?.access_token) {
      return clearState(NextResponse.redirect(new URL("/login?error=google_token_failed", origin)));
    }

    const userInfoRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    const profile = await userInfoRes.json().catch(() => null);
    const email = String(profile?.email || "").trim().toLowerCase();

    if (!userInfoRes.ok || !email || profile?.email_verified === false) {
      return clearState(NextResponse.redirect(new URL("/login?error=google_email_unverified", origin)));
    }

    try {
      await initDatabase();
    } catch {
      // Ignore if already initialized
    }
    await ensurePointsSchema();

    let userRes = await query(
      `SELECT id, name, phone_number, email, role, venue_id, COALESCE(points_balance, 0)::int AS points_balance
       FROM public.users
       WHERE LOWER(email) = LOWER($1)
       LIMIT 1`,
      [email]
    );

    let user = userRes.rows[0] || null;
    if (!user) {
      const displayName = String(profile?.name || email.split("@")[0] || "Member TitikFokus").trim();
      const randomPasswordHash = hashSecret(crypto.randomUUID() + crypto.randomBytes(16).toString("hex"));
      const insertRes = await query(
        `INSERT INTO public.users (name, email, phone_number, password_hash, role, points_balance)
         VALUES ($1, $2, NULL, $3, 'USER', 0)
         RETURNING id, name, phone_number, email, role, venue_id, COALESCE(points_balance, 0)::int AS points_balance`,
        [displayName, email, randomPasswordHash]
      );
      user = insertRes.rows[0];
    }

    const targetUrl = new URL("/login", origin);
    targetUrl.searchParams.set("google_auth", "1");
    if (nextPath && nextPath !== "/") {
      targetUrl.searchParams.set("next", nextPath);
    }

    const response = clearState(NextResponse.redirect(targetUrl));
    return attachSessionCookie(response, user, request);
  } catch (err) {
    console.error("Google OAuth callback error:", err?.message || err);
    return clearState(NextResponse.redirect(new URL("/login?error=google_failed", origin)));
  }
}
