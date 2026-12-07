import crypto from "crypto";
import { NextResponse } from "next/server";
import { query } from "@/lib/db";

const SESSION_COOKIE = "cinepolos_session";
const OTP_PROOF_COOKIE = "cinepolos_otp_proof";

function getSecret() {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim()) {
    return process.env.SESSION_SECRET.trim();
  }
  if (process.env.DATABASE_URL) {
    return crypto
      .createHmac("sha256", "cinepolos-session-kdf-v1")
      .update(process.env.DATABASE_URL)
      .digest("hex");
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET must be set in production.");
  }
  return "cinepolos-dev-fallback-secret";
}

function signPayload(payloadObj) {
  const data = Buffer.from(JSON.stringify(payloadObj)).toString("base64url");
  const sig = crypto.createHmac("sha256", getSecret()).update(data).digest("base64url");
  return `${data}.${sig}`;
}

function verifyToken(token) {
  if (!token || typeof token !== "string" || !token.includes(".")) return null;
  const [data, sig] = token.split(".");
  if (!data || !sig) return null;
  const expected = crypto.createHmac("sha256", getSecret()).update(data).digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(data, "base64url").toString("utf8"));
    if (parsed.exp && Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function isSecureCookie(request) {
  if (request) {
    const proto = request.headers?.get?.("x-forwarded-proto");
    if (proto) return proto.split(",")[0].trim() === "https";
    if (request.url?.startsWith("https://")) return true;
    if (request.url?.startsWith("http://")) return false;
  }
  return process.env.VERCEL === "1";
}

export function attachSessionCookie(response, user, request) {
  const token = signPayload({
    uid: Number(user.id),
    role: user.role || "USER",
    cid: user.venue_id || user.venueId || user.cinema_id || user.cinemaId || null,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
  });
  response.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: isSecureCookie(request),
    maxAge: 7 * 24 * 60 * 60,
  });
  return response;
}

export function clearSessionCookie(response) {
  response.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}

export function attachOtpProofCookie(response, email, request) {
  const token = signPayload({
    email: String(email || "").toLowerCase(),
    exp: Date.now() + 10 * 60 * 1000,
  });
  response.cookies.set(OTP_PROOF_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: isSecureCookie(request),
    maxAge: 10 * 60,
  });
  return response;
}

export function verifyOtpProofCookie(request, expectedEmail) {
  const raw = request.cookies?.get(OTP_PROOF_COOKIE)?.value;
  const parsed = verifyToken(raw);
  if (!parsed || !parsed.email) return false;
  return parsed.email.toLowerCase() === String(expectedEmail || "").toLowerCase();
}

export function clearOtpProofCookie(response) {
  response.cookies.set(OTP_PROOF_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}

export async function getSessionUser(request) {
  const raw = request.cookies?.get(SESSION_COOKIE)?.value;
  const parsed = verifyToken(raw);
  if (!parsed?.uid) return null;

  const res = await query(
    "SELECT id, name, email, phone_number, role, venue_id FROM public.users WHERE id = $1 LIMIT 1",
    [Number(parsed.uid)]
  );
  if (res.rows.length === 0) return null;
  const u = res.rows[0];
  return {
    id: Number(u.id),
    name: u.name,
    email: u.email,
    phoneNumber: u.phone_number,
    role: u.role || "USER",
    venueId: u.venue_id ? Number(u.venue_id) : null,
    cinemaId: u.venue_id ? Number(u.venue_id) : null,
  };
}

export async function requireAuth(request) {
  const user = await getSessionUser(request);
  if (!user) {
    return {
      error: NextResponse.json({ success: false, error: "Autentikasi diperlukan." }, { status: 401 }),
    };
  }
  return { user };
}

export async function requireStaff(
  request,
  allowedRoles = ["ADMIN", "OFFICER", "KASIR"]
) {
  const { user, error } = await requireAuth(request);
  if (error) return { error };
  if (!allowedRoles.includes(user.role)) {
    return {
      error: NextResponse.json({ success: false, error: "Akses ditolak." }, { status: 403 }),
    };
  }
  return { user };
}
