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

export default function LoginPage() {
  const router = useRouter();
  const { lang, localePath } = useLang();
  const isId = lang === "id";
  const liveBrand = useLiveBrand();
  const brandDisplay = String(liveBrand.brandName || BRAND.brandName || "Workmora").replace(/cin[eé]mora/gi, "Workmora");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    if (!email.trim() || !password) {
      setErrorMsg(isId ? "Email dan password wajib diisi." : "Email and password are required.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          password,
          portal: "mtixx",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || (isId ? "Email atau password salah." : "Invalid email or password."));
        return;
      }

      if (typeof window !== "undefined") {
        localStorage.setItem("cinepolos_user", JSON.stringify(data.user));
        localStorage.setItem("mtixx_user", JSON.stringify(data.user));
        if (["ADMIN", "OFFICER", "KASIR"].includes(data.user?.role)) {
          localStorage.setItem("cinepolos_admin_user", JSON.stringify(data.user));
        } else {
          localStorage.removeItem("cinepolos_admin_user");
        }
      }

      const params = new URLSearchParams(window.location.search);
      const nextUrl = params.get("next");
      const isStaff = ["ADMIN", "OFFICER", "KASIR"].includes(data.user?.role);

      if (isStaff) {
        router.push(nextUrl && nextUrl.startsWith("/admin") ? nextUrl : "/admin");
      } else {
        router.push(nextUrl && nextUrl.startsWith("/") && !nextUrl.startsWith("/admin") ? nextUrl : localePath("/"));
      }
    } catch {
      setErrorMsg(isId ? "Gagal terhubung ke server." : "Failed to connect to server.");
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
        <Link href={localePath("/")} className="text-sm font-semibold text-stone-600 hover:text-[#141414] transition">
          ← {isId ? "Kembali ke Beranda" : "Back to Home"}
        </Link>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md space-y-7">
          <div className="space-y-2 text-center">
            <h1 className="font-['Playfair_Display',Georgia,serif] text-3xl sm:text-4xl font-bold tracking-[-0.02em] text-[#141414]">
              {isId ? `Masuk ke ${brandDisplay}` : `Sign in to ${brandDisplay}`}
            </h1>
            <p className="text-sm text-stone-600">
              {isId
                ? "Masuk dengan email dan password."
                : "Sign in with your email and password."}
            </p>
          </div>

          <form
            onSubmit={handleSubmit}
            className="rounded-xl bg-white border border-stone-200 p-6 sm:p-8 space-y-5"
          >
            {errorMsg && (
              <div className="rounded-lg bg-rose-50 border border-rose-200 px-4 py-3 text-sm font-medium text-rose-700">
                {errorMsg}
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="login-email" className="block text-sm font-bold text-[#141414]">
                Email
              </label>
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={isId ? "nama@email.com" : "name@email.com"}
                className="w-full rounded-lg border border-stone-300 bg-[#FDF8F3]/50 px-4 py-3 text-sm text-[#141414] placeholder-stone-400 focus:border-[#141414] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="login-password" className="block text-sm font-bold text-[#141414]">
                  Password
                </label>
                <Link href={localePath("/lupa-pin")} className="text-xs font-semibold text-[#D94E32] hover:underline">
                  {isId ? "Lupa password?" : "Forgot password?"}
                </Link>
              </div>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isId ? "Masukkan password Anda" : "Enter your password"}
                  className="w-full rounded-lg border border-stone-300 bg-[#FDF8F3]/50 px-4 py-3 pr-12 text-sm text-[#141414] placeholder-stone-400 focus:border-[#141414] focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  aria-label={showPassword ? "Sembunyikan password" : "Lihat password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-500 hover:text-[#141414] p-1 transition"
                >
                  {showPassword ? (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden="true">
                      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                      <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
                      <line x1="1" y1="1" x2="23" y2="23" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden="true">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-full bg-[#D94E32] py-3.5 text-sm font-bold text-white hover:bg-[#c44228] transition disabled:opacity-50"
            >
              {loading ? (isId ? "Memproses..." : "Signing in...") : (isId ? "Masuk" : "Sign In")}
            </button>

            <div className="pt-2 border-t border-stone-100 text-center text-sm text-stone-600">
              {isId ? "Belum punya akun?" : "Don't have an account?"}{" "}
              <Link href={localePath("/register")} className="font-bold text-[#D94E32] hover:underline">
                {isId ? "Daftar sekarang" : "Create account"}
              </Link>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
