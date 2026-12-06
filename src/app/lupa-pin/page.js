"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BRAND, BRAND_SHORT_PARTS, ACCENT_COLOR as ACCENT, AMBIENT_BG, getFooterBrandDisplay } from "@/lib/brand";
import { useLiveBrand } from "@/lib/useLiveBrand";

export default function LupaPinPage() {
  const router = useRouter();
  const liveBrand = useLiveBrand();
  const footerBrand = getFooterBrandDisplay(liveBrand);
  const [step, setStep] = useState(1);
  const [identifier, setIdentifier] = useState("");
  const [targetEmail, setTargetEmail] = useState("");
  const [previewCode, setPreviewCode] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [verifiedUser, setVerifiedUser] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const handleSendOtp = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");
    if (!identifier.trim()) {
      setErrorMsg("Masukkan nomor telepon atau email terdaftar.");
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch("/api/auth/otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: identifier.trim(),
          purpose: "forgot_pin",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || "Gagal mengirim kode OTP.");
        return;
      }
      setTargetEmail(data.email || identifier.trim());
      setPreviewCode(data.previewCode || "");
      setStep(2);
      setSuccessMsg(`Kode OTP telah dikirim ke ${data.email}.`);
    } catch {
      setErrorMsg("Terjadi kesalahan koneksi ke server.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (!/^\d{6}$/.test(otpCode)) {
      setErrorMsg("Masukkan 6 digit kode OTP yang dikirim ke email.");
      return;
    }

    setIsLoading(true);
    try {
      const verifyRes = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: targetEmail, code: otpCode }),
      });
      const verifyData = await verifyRes.json();
      if (!verifyRes.ok || !verifyData.success) {
        setErrorMsg(verifyData.error || "Kode OTP salah atau kedaluwarsa.");
        return;
      }

      setVerifiedUser(verifyData.user || null);
      setStep(3);
      setSuccessMsg("OTP berhasil diverifikasi! Silakan buat PIN baru 6 digit.");
    } catch {
      setErrorMsg("Terjadi kesalahan koneksi ke server.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSaveNewPin = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (!/^\d{6}$/.test(newPin)) {
      setErrorMsg("PIN baru harus terdiri dari 6 digit angka.");
      return;
    }
    if (newPin !== confirmPin) {
      setErrorMsg("Konfirmasi PIN baru tidak cocok.");
      return;
    }

    setIsLoading(true);
    try {
      const pinRes = await fetch("/api/auth/pin", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPin }),
      });
      const pinData = await pinRes.json();
      if (!pinRes.ok || !pinData.success) {
        setErrorMsg(pinData.error || "Gagal menyimpan PIN baru.");
        return;
      }

      if (typeof window !== "undefined" && verifiedUser) {
        localStorage.setItem("cinepolos_user", JSON.stringify(verifiedUser));
      }
      alert(`PIN baru berhasil disimpan! Kamu sudah masuk ke akun ${BRAND.brandName}.`);
      router.push("/");
    } catch {
      setErrorMsg("Terjadi kesalahan koneksi ke server.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div style={AMBIENT_BG} className="min-h-screen text-slate-800 flex flex-col justify-between">
      <header className="w-full px-4 sm:px-6 py-4 border-b border-slate-200/50 bg-white/70 backdrop-blur-xs">
        <div className="mx-auto max-w-6xl flex items-center justify-between gap-3">
          <Link href="/" className="inline-flex items-baseline gap-1" aria-label="Kembali ke Beranda">
            <span className="text-xl sm:text-2xl font-bold tracking-tight">
              <span style={{ color: "var(--brand-primary)" }}>{BRAND.brandPrefix}</span>
              <span style={{ color: "var(--brand-accent)" }}>{BRAND.brandAccent}</span>
            </span>
          </Link>
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
          >
            <span>←</span>
            <span>Kembali ke Login</span>
          </Link>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-[400px]">
          <div className="mb-4 flex items-center gap-2.5">
            <span className="text-lg font-extrabold tracking-tight" style={{ color: "var(--brand-primary)" }}>
              {BRAND_SHORT_PARTS.prefix}
              {BRAND_SHORT_PARTS.dot && (
                <span style={{ color: "var(--brand-accent)" }}>•</span>
              )}
              {BRAND_SHORT_PARTS.suffix}
            </span>
            <h1 className="text-sm sm:text-[15px] font-bold text-slate-800">
              Lupa PIN Akun
            </h1>
          </div>

          <div className="rounded-2xl bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.06)] border border-slate-100">
            {errorMsg && (
              <div className="mb-4 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                {errorMsg}
              </div>
            )}
            {successMsg && (
              <div className="mb-4 rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-semibold text-emerald-700">
                {successMsg}
              </div>
            )}

            {step === 1 ? (
              <form onSubmit={handleSendOtp} className="space-y-4">
                <p className="text-xs text-slate-500 leading-relaxed">
                  Masukkan nomor telepon atau email akun <strong className="text-slate-700">{BRAND.brandShort}</strong> kamu. Kami akan mengirimkan kode OTP 6 digit ke email terdaftar untuk membuat PIN baru.
                </p>
                <div>
                  <label htmlFor="forgot-identifier" className="block text-[11px] font-semibold text-slate-600 mb-1.5">
                    Nomor Telepon atau Email
                  </label>
                  <input
                    id="forgot-identifier"
                    type="text"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="Nomor telepon atau Email"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-3 text-xs sm:text-[13px] text-slate-900 placeholder-slate-400 focus:border-[var(--brand-accent)] focus:ring-1 focus:ring-[var(--brand-accent)] focus:outline-none transition"
                    required
                  />
                </div>
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full rounded-full bg-[#18181B] hover:bg-[#27272A] py-3 text-xs sm:text-[13px] font-semibold text-white shadow-xs transition active:scale-[0.99] disabled:opacity-50"
                >
                  {isLoading ? "Mengirim OTP..." : "Kirim Kode OTP"}
                </button>
              </form>
            ) : step === 2 ? (
              <form onSubmit={handleVerifyOtp} className="space-y-4">
                <p className="text-xs text-slate-500 leading-relaxed">
                  Masukkan 6 digit kode OTP yang dikirim ke <strong className="text-slate-800">{targetEmail}</strong> untuk memverifikasi akun kamu.
                </p>
                {previewCode && (
                  <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-[11px] font-semibold text-amber-800">
                    Mode Dev — Kode OTP: <span className="font-mono font-bold">{previewCode}</span>
                  </div>
                )}
                <div>
                  <label htmlFor="forgot-otp" className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Kode OTP (6 digit)
                  </label>
                  <input
                    id="forgot-otp"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="Masukkan 6 digit OTP"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-3 text-xs sm:text-[13px] text-slate-900 placeholder-slate-400 focus:border-[var(--brand-accent)] focus:ring-1 focus:ring-[var(--brand-accent)] focus:outline-none transition tracking-widest"
                    required
                  />
                </div>
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full rounded-full bg-[#18181B] hover:bg-[#27272A] py-3 text-xs sm:text-[13px] font-semibold text-white shadow-xs transition active:scale-[0.99] disabled:opacity-50"
                >
                  {isLoading ? "Memverifikasi OTP..." : "Verifikasi OTP"}
                </button>
                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setStep(1);
                      setOtpCode("");
                      setErrorMsg("");
                      setSuccessMsg("");
                    }}
                    className="text-xs font-semibold text-[var(--brand-accent)] hover:underline"
                  >
                    Kirim Ulang / Ganti Akun
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleSaveNewPin} className="space-y-4">
                <p className="text-xs text-slate-500 leading-relaxed">
                  Buat PIN baru (6 digit angka) untuk akun <strong className="text-slate-800">{targetEmail}</strong>.
                </p>
                <div>
                  <label htmlFor="forgot-new-pin" className="block text-[11px] font-semibold text-slate-600 mb-1">
                    PIN Baru (6 digit angka)
                  </label>
                  <div className="relative">
                    <input
                      id="forgot-new-pin"
                      type={showPin ? "text" : "password"}
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={6}
                      value={newPin}
                      onChange={(e) => setNewPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      placeholder="PIN baru (6 digit)"
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-3 pr-10 text-xs sm:text-[13px] text-slate-900 placeholder-slate-400 focus:border-[var(--brand-accent)] focus:ring-1 focus:ring-[var(--brand-accent)] focus:outline-none transition tracking-wide"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPin(!showPin)}
                      className="absolute right-3 top-3 text-xs font-semibold text-slate-400 hover:text-slate-600"
                    >
                      {showPin ? "Tutup" : "Lihat"}
                    </button>
                  </div>
                </div>
                <div>
                  <label htmlFor="forgot-confirm-pin" className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Konfirmasi PIN Baru
                  </label>
                  <input
                    id="forgot-confirm-pin"
                    type={showPin ? "text" : "password"}
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={6}
                    value={confirmPin}
                    onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="Ulangi PIN baru (6 digit)"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-3 text-xs sm:text-[13px] text-slate-900 placeholder-slate-400 focus:border-[var(--brand-accent)] focus:ring-1 focus:ring-[var(--brand-accent)] focus:outline-none transition tracking-wide"
                    required
                  />
                </div>
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full rounded-full bg-[#18181B] hover:bg-[#27272A] py-3 text-xs sm:text-[13px] font-semibold text-white shadow-xs transition active:scale-[0.99] disabled:opacity-50"
                >
                  {isLoading ? "Menyimpan..." : "Simpan PIN Baru"}
                </button>
              </form>
            )}
          </div>
        </div>
      </main>

      <footer className="w-full py-4 text-center text-[11px] text-slate-400">
        {footerBrand.copyright} • {footerBrand.brandShort} Online Cinema Ticketing
      </footer>
    </div>
  );
}
