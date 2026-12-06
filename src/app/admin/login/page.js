"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BRAND, BRAND_SHORT_PARTS, ACCENT_COLOR as ACCENT, AMBIENT_BG } from "@/lib/brand";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const handleAdminLogin = async (e) => {
    e.preventDefault();
    setErrorMsg("");

    if (!email || !password) {
      setErrorMsg("Email dan kata sandi wajib diisi.");
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, portal: "admin" }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        setErrorMsg(data.error || "Gagal masuk. Periksa kembali email dan password.");
      } else {
        if (typeof window !== "undefined") {
          localStorage.setItem("cinepolos_user", JSON.stringify(data.user));
          localStorage.setItem("mtixx_user", JSON.stringify(data.user));
        }
        // Langsung masuk ke dashboard admin dengan full navigation agar cookie session langsung aktif
        if (typeof window !== "undefined") {
          window.location.href = "/admin";
        } else {
          router.push("/admin");
        }
      }
    } catch {
      setErrorMsg("Terjadi gangguan koneksi ke server database.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div style={AMBIENT_BG} className="min-h-screen text-slate-800 flex flex-col justify-between">
      {/* Top Navbar: Minimalist Cinépolos Logo */}
      <header className="w-full px-6 py-4 border-b border-slate-200/50 bg-white/70 backdrop-blur-xs">
        <div className="mx-auto max-w-6xl">
          <Link href="/" className="inline-flex items-baseline gap-1" aria-label="Kembali ke Beranda">
            <span className="text-xl sm:text-2xl font-bold tracking-tight">
              <span style={{ color: "var(--brand-primary)" }}>{BRAND.brandPrefix}</span>
              <span style={{ color: "var(--brand-accent)" }}>{BRAND.brandAccent}</span>
            </span>
          </Link>
        </div>
      </header>

      {/* Main Centered Admin Login Section */}
      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-[400px]">
          {/* Brand & Heading above card */}
          <div className="mb-4 text-left">
            <div className="flex items-center gap-1.5">
              <span className="text-xl sm:text-2xl font-black tracking-tight" style={{ color: "var(--brand-primary)" }}>
                {BRAND_SHORT_PARTS.prefix}
                {BRAND_SHORT_PARTS.dot && (
                  <span style={{ color: "var(--brand-accent)" }}>{BRAND_SHORT_PARTS.dot}</span>
                )}
                {BRAND_SHORT_PARTS.suffix}
              </span>
              <span className="rounded-md bg-amber-50 text-amber-800 border border-amber-200/80 text-[10px] font-bold px-1.5 py-0.5 uppercase tracking-wider">
                Admin
              </span>
            </div>
            <h1 className="mt-1.5 text-base sm:text-lg font-bold text-slate-800">
              Masuk akun admin & petugas
            </h1>
          </div>

          {/* Login Card */}
          <div className="rounded-2xl bg-white p-6 sm:p-7 shadow-[0_4px_24px_var(--brand-accent-shadow)] border border-slate-100">
            {errorMsg && (
              <div className="mb-4 rounded-xl bg-red-50 border border-red-200/80 p-3 text-xs text-red-700 flex items-start gap-2">
                <span className="font-bold text-red-800 text-sm leading-none">✕</span>
                <span className="leading-snug">{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleAdminLogin} className="space-y-4">
              {/* Email Administrator Input */}
              <div>
                <label htmlFor="admin-email" className="sr-only">
                  Email administrator
                </label>
                <div className="relative">
                  <input
                    id="admin-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Email administrator"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-3 text-xs sm:text-[13px] text-slate-900 placeholder-slate-400 focus:border-[var(--brand-accent)] focus:ring-1 focus:ring-[var(--brand-accent)] focus:outline-none transition"
                    required
                  />
                </div>
              </div>

              {/* Password Input with Eye Toggle (Alphanumeric, Not PIN) */}
              <div>
                <label htmlFor="admin-password" className="sr-only">
                  Kata sandi
                </label>
                <div className="relative">
                  <input
                    id="admin-password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan kata sandi kamu"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-3 pr-10 text-xs sm:text-[13px] text-slate-900 placeholder-slate-400 focus:border-[var(--brand-accent)] focus:ring-1 focus:ring-[var(--brand-accent)] focus:outline-none transition"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 focus:outline-none"
                    aria-label={showPassword ? "Sembunyikan Kata Sandi" : "Tampilkan Kata Sandi"}
                  >
                    {showPassword ? (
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

              {/* Switch to Audience Login */}
              <div className="text-center pt-1">
                <Link
                  href="/login"
                  className="text-xs sm:text-[13px] font-semibold text-[var(--brand-accent)] hover:underline"
                >
                  Masuk sebagai penonton {BRAND_SHORT_PARTS.prefix}{BRAND_SHORT_PARTS.dot}{BRAND_SHORT_PARTS.suffix}?
                </Link>
              </div>
            </form>

            {/* Quick Demo Credentials Info for 3 Internal Roles */}
            <div className="mt-5 pt-4 border-t border-slate-100 text-[11px] text-slate-500 space-y-1.5">
              <div className="flex justify-between items-center">
                <span className="font-semibold text-slate-700">Admin (Semua Bioskop):</span>
                <span className="tabular-nums text-slate-600">admin@cinepolos.id (pass: admin123)</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="font-semibold text-slate-700">Petugas Bioskop (Jadwal):</span>
                <span className="tabular-nums text-slate-600">petugas@cinepolos.id (pass: petugas123)</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="font-semibold text-slate-700">Petugas Outlet (Gate/Kasir):</span>
                <span className="tabular-nums text-slate-600">outlet@cinepolos.id (pass: outlet123)</span>
              </div>
            </div>
          </div>

          {/* Bottom Back Link */}
          <div className="mt-4 text-center text-xs text-slate-500">
            <Link
              href="/"
              className="inline-flex items-center gap-1 font-medium text-slate-500 hover:text-slate-800 transition"
            >
              ← Kembali ke Beranda {BRAND.brandName}
            </Link>
          </div>
        </div>
      </main>

      {/* Subtle Footer */}
      <footer className="w-full py-4 text-center text-[11px] text-slate-400">
        © 2026 {BRAND.brandName} • Portal Manajemen Internal
      </footer>
    </div>
  );
}
