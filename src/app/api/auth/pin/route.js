import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { hashSecret, verifySecret } from "@/lib/password";
import { clearOtpProofCookie, requireAuth, verifyOtpProofCookie } from "@/lib/session";

export async function PUT(request) {
  try {
    const { user, error } = await requireAuth(request);
    if (error) return error;

    const body = await request.json();
    const newPassword = String(body.newPassword || body.newPin || "").trim();
    const currentPassword = String(body.currentPassword || body.currentPin || "").trim();

    if (newPassword.length < 6) {
      return NextResponse.json(
        { success: false, error: "Password baru minimal 6 karakter." },
        { status: 400 }
      );
    }

    const hasOtpProof = verifyOtpProofCookie(request, user.email);
    if (!hasOtpProof) {
      if (!currentPassword) {
        return NextResponse.json(
          { success: false, error: "Verifikasi OTP atau password lama diperlukan." },
          { status: 403 }
        );
      }
      const curRes = await query("SELECT password_hash FROM public.users WHERE id = $1 LIMIT 1", [
        user.id,
      ]);
      if (curRes.rows.length === 0 || !verifySecret(currentPassword, curRes.rows[0].password_hash)) {
        return NextResponse.json({ success: false, error: "Password lama salah." }, { status: 403 });
      }
    }

    const hashedPassword = hashSecret(newPassword);
    await query("UPDATE public.users SET password_hash = $1 WHERE id = $2", [hashedPassword, user.id]);

    const res = NextResponse.json({ success: true });
    return clearOtpProofCookie(res);
  } catch (error) {
    console.error("Update password error:", error);
    return NextResponse.json(
      { success: false, error: "Gagal memperbarui password: " + error.message },
      { status: 500 }
    );
  }
}
