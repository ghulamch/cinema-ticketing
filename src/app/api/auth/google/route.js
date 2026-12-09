import crypto from "crypto";
import { NextResponse } from "next/server";

const GOOGLE_STATE_COOKIE = "titikfokus_google_state";

function safeNextPath(raw) {
  const val = String(raw || "").trim();
  if (!val || !val.startsWith("/") || val.startsWith("//") || val.startsWith("/admin")) {
    return "/";
  }
  return val;
}

export async function GET(request) {
  const { searchParams, origin } = new URL(request.url);
  const nextPath = safeNextPath(searchParams.get("next"));

  const clientId = String(process.env.GOOGLE_CLIENT_ID || "").trim();
  const clientSecret = String(process.env.GOOGLE_CLIENT_SECRET || "").trim();
  if (!clientId || !clientSecret) {
    return NextResponse.redirect(new URL("/login?error=google_not_configured", origin));
  }

  const baseUrl = String(process.env.NEXT_PUBLIC_APP_URL || origin).replace(/\/+$/, "");
  const redirectUri = `${baseUrl}/api/auth/google/callback`;
  const nonce = crypto.randomBytes(16).toString("hex");
  const statePayload = Buffer.from(JSON.stringify({ nonce, next: nextPath })).toString("base64url");

  const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authUrl.searchParams.set("client_id", clientId);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("scope", "openid email profile");
  authUrl.searchParams.set("state", statePayload);
  authUrl.searchParams.set("prompt", "select_account");

  const res = NextResponse.redirect(authUrl);
  res.cookies.set(GOOGLE_STATE_COOKIE, nonce, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 10 * 60,
  });
  return res;
}
