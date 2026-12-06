"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BRAND, BRAND_SHORT_PARTS, ACCENT_COLOR as ACCENT, AMBIENT_BG, getFooterBrandDisplay } from "@/lib/brand";
import { useLiveBrand } from "@/lib/useLiveBrand";

export default function LoginPage() {
  const router = useRouter();
  const liveBrand = useLiveBrand();
  const footerBrand = getFooterBrandDisplay(liveBrand);
  const [phoneNumber, setPhoneNumber] = useState("");
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!phoneNumber || !pin) {
      alert("Harap masukkan nomor telepon / email dan PIN kamu.");
      return;
    }
    setIsLoading(true);
    try {
      const res = await fetch("/api/auth/otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: phoneNumber, pin, purpose: "login" }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        alert(data.error || "Gagal masuk. Periksa kembali nomor telepon / email dan PIN kamu.");
      } else {
        if (typeof window !== "undefined") {
          sessionStorage.setItem(
            "cinepolos_pending_otp",
            JSON.stringify({
              email: data.email,
              identifier: phoneNumber,
              previewCode: data.previewCode || "",
            })
          );
        }
        router.push("/verify-otp");
      }
    } catch {
      alert("Gagal terhubung ke server.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div style={AMBIENT_BG} className="min-h-screen text-slate-800 flex flex-col justify-between">
      {/* Top Navbar: Minimalist Cinépolos Logo + Back Button */}
      <header className="w-full px-4 sm:px-6 py-4 border-b border-slate-200/50 bg-white/70 backdrop-blur-xs">
        <div className="mx-auto max-w-6xl flex items-center justify-between gap-3">
          <Link href="/" className="inline-flex items-baseline gap-1" aria-label="Kembali ke Beranda">
            <span className="text-xl sm:text-2xl font-bold tracking-tight">
              <span style={{ color: "var(--brand-primary)" }}>{BRAND.brandPrefix}</span>
              <span style={{ color: "var(--brand-accent)" }}>{BRAND.brandAccent}</span>
            </span>
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
          >
            <span>←</span>
            <span>Kembali</span>
          </Link>
        </div>
      </header>

      {/* Main Centered Login Section */}
      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-[400px]">
          {/* Brand & Heading above card */}
          <div className="mb-4 text-left">
            <div className="flex items-center gap-1">
              <span className="text-xl sm:text-2xl font-black tracking-tight" style={{ color: "var(--brand-primary)" }}>
                {BRAND_SHORT_PARTS.prefix}
                {BRAND_SHORT_PARTS.dot && (
                  <span style={{ color: "var(--brand-accent)" }}>{BRAND_SHORT_PARTS.dot}</span>
                )}
                {BRAND_SHORT_PARTS.suffix}
              </span>
            </div>
            <h1 className="mt-1.5 text-base sm:text-lg font-bold text-slate-800">
              Hai, senang ketemu lagi!
            </h1>
          </div>

          {/* Login Card */}
          <div className="rounded-2xl bg-white p-6 sm:p-7 shadow-[0_4px_24px_var(--brand-accent-shadow)] border border-slate-100">
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Nomor Telepon Input */}
              <div>
                <label htmlFor="login-phone" className="block text-[11px] font-semibold text-slate-600 mb-1.5">
                  Nomor Telepon atau Email
                </label>
                <div className="relative">
                  <input
                    id="login-phone"
                    type="text"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    placeholder="Contoh: 081234567890 atau email@domain.com"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-3 text-xs sm:text-[13px] text-slate-900 placeholder-slate-400 focus:border-[var(--brand-accent)] focus:ring-1 focus:ring-[var(--brand-accent)] focus:outline-none transition"
                    required
                  />
                </div>
              </div>

              {/* PIN Input with Eye Toggle */}
              <div>
                <label htmlFor="login-pin" className="block text-[11px] font-semibold text-slate-600 mb-1.5">
                  PIN (6 digit angka)
                </label>
                <div className="relative">
                  <input
                    id="login-pin"
                    type={showPin ? "text" : "password"}
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={6}
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="Masukkan PIN kamu"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-3 pr-10 text-xs sm:text-[13px] text-slate-900 placeholder-slate-400 focus:border-[var(--brand-accent)] focus:ring-1 focus:ring-[var(--brand-accent)] focus:outline-none transition tracking-wide"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPin(!showPin)}
                    className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 focus:outline-none"
                    aria-label={showPin ? "Sembunyikan PIN" : "Tampilkan PIN"}
                  >
                    {showPin ? (
                      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                        <path d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18" />
                      </svg>
                    ) : (
                      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                        <path d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>

              {/* Submit Button */}
              <div className="pt-1">
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full rounded-full bg-[#18181B] hover:bg-[#27272A] py-3 text-xs sm:text-[13px] font-semibold text-white shadow-xs transition active:scale-[0.99] disabled:opacity-50"
                >
                  {isLoading ? "Memproses..." : "Login"}
                </button>
              </div>

              {/* Forgot PIN Link */}
              <div className="text-center pt-1">
                <Link
                  href="/lupa-pin"
                  className="text-xs sm:text-[13px] font-semibold text-[var(--brand-accent)] hover:underline"
                >
                  Lupa PIN?
                </Link>
              </div>
            </form>
          </div>

          {/* Bottom Link: Register */}
          <div className="mt-4 text-center text-xs text-slate-500">
            <span>Gak punya akun? </span>
            <Link
              href="/register"
              className="font-bold text-[var(--brand-accent)] hover:underline"
            >
              Yuk, buat akun
            </Link>
          </div>
        </div>
      </main>

      {/* Subtle Footer */}
      <footer className="w-full py-4 text-center text-[11px] text-slate-400">
        {footerBrand.copyright} • {footerBrand.brandShort} Online Cinema Ticketing
      </footer>
    </div>
  );
}
