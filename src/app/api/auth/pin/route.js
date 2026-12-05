import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { hashSecret, verifySecret } from "@/lib/password";
import { clearOtpProofCookie, requireAuth, verifyOtpProofCookie } from "@/lib/session";

export async function PUT(request) {
  try {
    const { user, error } = await requireAuth(request);
    if (error) return error;

    const body = await request.json();
    const newPin = (body.newPin || "").trim();
    const currentPin = (body.currentPin || "").trim();

    if (!/^\d{6}$/.test(newPin)) {
      return NextResponse.json(
        { success: false, error: "PIN baru harus terdiri dari 6 digit angka." },
        { status: 400 }
      );
    }

    const hasOtpProof = verifyOtpProofCookie(request, user.email);
    if (!hasOtpProof) {
      if (!currentPin) {
        return NextResponse.json(
          { success: false, error: "Verifikasi OTP atau PIN lama diperlukan." },
          { status: 403 }
        );
      }
      const curRes = await query("SELECT password_hash FROM users WHERE id = $1 LIMIT 1", [
        user.id,
      ]);
      if (curRes.rows.length === 0 || !verifySecret(currentPin, curRes.rows[0].password_hash)) {
        return NextResponse.json({ success: false, error: "PIN lama salah." }, { status: 403 });
      }
    }

    const hashedPin = hashSecret(newPin);
    await query("UPDATE users SET password_hash = $1 WHERE id = $2", [hashedPin, user.id]);

    const res = NextResponse.json({ success: true });
    return clearOtpProofCookie(res);
  } catch (error) {
    console.error("Update PIN error:", error);
    return NextResponse.json(
      { success: false, error: "Gagal memperbarui PIN: " + error.message },
      { status: 500 }
    );
  }
}
