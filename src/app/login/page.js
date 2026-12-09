"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLang } from "@/lib/i18n";
import { BRAND } from "@/lib/brand";
import { useLiveBrand } from "@/lib/useLiveBrand";

export default function LoginPage() {
  const router = useRouter();
  const { lang, localePath } = useLang();
  const isId = lang === "id";
  const liveBrand = useLiveBrand();
  const brandDisplay = String(liveBrand.brandName || BRAND.brandName || "TitikFokus").replace(/cin[eé]mora|workmora/gi, "TitikFokus");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [googleNextPath, setGoogleNextPath] = useState("");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const nextUrl = params.get("next") || "";
    if (nextUrl && nextUrl.startsWith("/") && !nextUrl.startsWith("//")) {
      setGoogleNextPath(nextUrl);
    }

    const errCode = params.get("error");
    if (errCode) {
      const errMap = {
        google_not_configured: "Login Google belum dikonfigurasi (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET).",
        google_cancelled: "Login Google dibatalkan.",
        google_state_invalid: "Sesi login Google kedaluwarsa. Silakan coba lagi.",
        google_token_failed: "Gagal memverifikasi otorisasi Google.",
        google_email_unverified: "Email akun Google Anda belum terverifikasi.",
        google_failed: "Terjadi kendala saat masuk dengan Google. Silakan coba lagi.",
      };
      setErrorMsg(errMap[errCode] || "Gagal masuk dengan Google.");
      return;
    }

    if (params.get("google_auth") === "1") {
      setLoading(true);
      fetch("/api/auth/profile", { cache: "no-store" })
        .then((r) => r.json())
        .then((res) => {
          if (res?.success && res?.profile) {
            const p = res.profile;
            const userObj = {
              id: p.id,
              fullName: p.name,
              phoneNumber: p.phone_number,
              email: p.email,
              role: p.role || "USER",
              venueId: p.venue_id || null,
              cinemaId: p.venue_id || null,
              pointsBalance: Number(p.points_balance || 0),
            };
            localStorage.setItem("cinepolos_user", JSON.stringify(userObj));
            localStorage.setItem("mtixx_user", JSON.stringify(userObj));
            const isStaff = ["ADMIN", "KASIR"].includes(userObj.role);
            if (isStaff) {
              localStorage.setItem("cinepolos_admin_user", JSON.stringify(userObj));
              router.replace(nextUrl && nextUrl.startsWith("/admin") ? nextUrl : "/admin");
            } else {
              localStorage.removeItem("cinepolos_admin_user");
              router.replace(nextUrl && nextUrl.startsWith("/") && !nextUrl.startsWith("/admin") ? nextUrl : "/");
            }
          } else {
            setErrorMsg("Gagal memuat sesi login Google.");
            setLoading(false);
          }
        })
        .catch(() => {
          setErrorMsg("Gagal terhubung ke server.");
          setLoading(false);
        });
      return;
    }

    // Redirect away if already logged in (verified via session cookie)
    fetch("/api/auth/profile", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((res) => {
        if (res?.success && res?.profile) {
          const isStaff = ["ADMIN", "KASIR"].includes(res.profile.role);
          if (isStaff) {
            router.replace(nextUrl && nextUrl.startsWith("/admin") ? nextUrl : "/admin");
          } else {
            router.replace(nextUrl && nextUrl.startsWith("/") && !nextUrl.startsWith("/admin") ? nextUrl : "/");
          }
        } else {
          localStorage.removeItem("cinepolos_user");
          localStorage.removeItem("mtixx_user");
          localStorage.removeItem("cinepolos_admin_user");
        }
      })
      .catch(() => {});
  }, [router]);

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
        if (["ADMIN", "KASIR"].includes(data.user?.role)) {
          localStorage.setItem("cinepolos_admin_user", JSON.stringify(data.user));
        } else {
          localStorage.removeItem("cinepolos_admin_user");
        }
      }

      const params = new URLSearchParams(window.location.search);
      const nextUrl = params.get("next");
      const isStaff = ["ADMIN", "KASIR"].includes(data.user?.role);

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
        <Link href={localePath("/")} className="flex items-center">
          <img src="/logo_titikfokus.svg" alt={brandDisplay} className="h-8 sm:h-9 w-auto" />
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
              className="w-full rounded-full bg-[#D94E32] py-3.5 text-sm font-bold text-white hover:bg-[#c44228] transition disabled:opacity-50 cursor-pointer"
            >
              {loading ? "Memproses..." : "Masuk"}
            </button>

            <div className="relative flex items-center py-1">
              <div className="grow border-t border-stone-200" />
              <span className="shrink mx-3 text-[11px] font-semibold uppercase tracking-wider text-stone-400">
                atau
              </span>
              <div className="grow border-t border-stone-200" />
            </div>

            <a
              href={googleNextPath ? `/api/auth/google?next=${encodeURIComponent(googleNextPath)}` : "/api/auth/google"}
              className="w-full rounded-full border border-stone-300 bg-white py-3 px-4 text-sm font-bold text-[#141414] hover:bg-stone-50 transition flex items-center justify-center gap-2.5"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.37 24 12 24Z" />
                <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
                <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.37 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
              </svg>
              <span>Masuk dengan Google</span>
            </a>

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
