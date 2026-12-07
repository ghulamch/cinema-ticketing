"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLang } from "@/lib/i18n";
import { BRAND } from "@/lib/brand";
import { useLiveBrand } from "@/lib/useLiveBrand";

function BrandMark() {
  return (
    <svg viewBox="0 0 28 28" fill="none" className="h-7 w-7 text-[#141414]" aria-hidden="true">
      <rect x="2" y="2" width="24" height="24" rx="6" stroke="currentColor" strokeWidth="2" />
      <path d="M7.5 9.5L11 18.5L14 11.5L17 18.5L20.5 9.5" stroke="#D94E32" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function ResetPasswordPage() {
  const router = useRouter();
  const { localePath } = useLang();
  const liveBrand = useLiveBrand();
  const brandDisplay = String(liveBrand.brandName || BRAND.brandName || "Workmora").replace(/cin[eé]mora/gi, "Workmora");

  const [step, setStep] = useState(1);
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const handleSendOtp = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    if (!email.trim()) {
      setErrorMsg("Masukkan alamat email terdaftar.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase(), purpose: "reset_pin" }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || "Gagal mengirim kode OTP.");
        return;
      }
      setStep(2);
    } catch {
      setErrorMsg("Gagal terhubung ke server.");
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    if (otp.trim().length !== 6) {
      setErrorMsg("Masukkan 6 digit kode OTP dari email Anda.");
      return;
    }
    if (newPassword.trim().length < 6) {
      setErrorMsg("Password baru minimal 6 karakter.");
      return;
    }
    setLoading(true);
    try {
      const verifyRes = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase(), code: otp.trim() }),
      });
      const verifyData = await verifyRes.json();
      if (!verifyRes.ok || !verifyData.success) {
        setErrorMsg(verifyData.error || "Kode OTP salah atau kedaluwarsa.");
        return;
      }

      const updRes = await fetch("/api/auth/pin", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword: newPassword.trim() }),
      });
      const updData = await updRes.json();
      if (!updRes.ok || !updData.success) {
        setErrorMsg(updData.error || "Gagal memperbarui password.");
        return;
      }

      setSuccessMsg("Password berhasil diperbarui! Mengalihkan ke halaman login...");
      setTimeout(() => router.push(localePath("/login")), 1500);
    } catch {
      setErrorMsg("Gagal terhubung ke server.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FDF8F3] text-[#141414] flex flex-col selection:bg-[#D94E32]/15 selection:text-[#141414]">
      <header className="w-full border-b border-stone-200/80 px-4 sm:px-8 lg:px-12 py-4 flex items-center justify-between">
        <Link href={localePath("/")} className="flex items-center gap-2.5">
          <BrandMark />
          <span className="text-lg font-extrabold tracking-tight text-[#141414]">{brandDisplay}</span>
        </Link>
        <Link href={localePath("/login")} className="text-sm font-semibold text-stone-600 hover:text-[#141414] transition">
          ← Kembali ke Login
        </Link>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md space-y-6">
          <div className="space-y-2 text-center">
            <h1 className="font-['Playfair_Display',Georgia,serif] text-3xl sm:text-4xl font-bold tracking-[-0.02em] text-[#141414]">
              Atur ulang password
            </h1>
            <p className="text-sm text-stone-600">
              {step === 1
                ? "Kami akan mengirimkan 6 digit kode verifikasi ke email Anda."
                : `Masukkan kode OTP yang dikirim ke ${email} beserta password baru.`}
            </p>
          </div>

          <div className="rounded-xl bg-white border border-stone-200 p-6 sm:p-8 space-y-5">
            {errorMsg && (
              <div className="rounded-lg bg-rose-50 border border-rose-200 px-4 py-3 text-sm font-medium text-rose-700">
                {errorMsg}
              </div>
            )}
            {successMsg && (
              <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm font-medium text-emerald-700">
                {successMsg}
              </div>
            )}

            {step === 1 ? (
              <form onSubmit={handleSendOtp} className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="reset-email" className="block text-sm font-bold text-[#141414]">
                    Email Terdaftar
                  </label>
                  <input
                    id="reset-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@email.com"
                    className="w-full rounded-lg border border-stone-300 bg-[#FDF8F3]/50 px-4 py-3 text-sm text-[#141414] placeholder-stone-400 focus:border-[#141414] focus:bg-white focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-full bg-[#141414] py-3.5 text-sm font-bold text-white hover:bg-[#292524] transition disabled:opacity-50"
                >
                  {loading ? "Mengirim OTP..." : "Kirim Kode Verifikasi"}
                </button>
              </form>
            ) : (
              <form onSubmit={handleResetPassword} className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="reset-otp" className="block text-sm font-bold text-[#141414]">
                    Kode OTP (6 Digit)
                  </label>
                  <input
                    id="reset-otp"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                    placeholder="000000"
                    className="w-full rounded-lg border border-stone-300 bg-[#FDF8F3]/50 px-4 py-3 text-center font-mono text-lg tracking-[0.4em] text-[#141414] focus:border-[#141414] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="reset-new-pw" className="block text-sm font-bold text-[#141414]">
                    Password Baru
                  </label>
                  <input
                    id="reset-new-pw"
                    type="password"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="w-full rounded-lg border border-stone-300 bg-[#FDF8F3]/50 px-4 py-3 text-sm text-[#141414] placeholder-stone-400 focus:border-[#141414] focus:bg-white focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-full bg-[#D94E32] py-3.5 text-sm font-bold text-white hover:bg-[#c44228] transition disabled:opacity-50"
                >
                  {loading ? "Menyimpan..." : "Simpan Password Baru"}
                </button>
              </form>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
