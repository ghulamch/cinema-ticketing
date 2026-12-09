"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLang } from "@/lib/i18n";
import { BRAND } from "@/lib/brand";
import { useLiveBrand } from "@/lib/useLiveBrand";

export default function RegisterPage() {
  const router = useRouter();
  const { lang, localePath } = useLang();
  const isId = lang === "id";
  const liveBrand = useLiveBrand();
  const brandDisplay = String(liveBrand.brandName || BRAND.brandName || "TitikFokus").replace(/cin[eé]mora|workmora/gi, "TitikFokus");

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (typeof window === "undefined") return;
    fetch("/api/auth/profile", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((res) => {
        if (res?.success && res?.profile) {
          const isStaff = ["ADMIN", "KASIR"].includes(res.profile.role);
          router.replace(isStaff ? "/admin" : "/");
        }
      })
      .catch(() => {});
  }, [router]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");

    if (!fullName.trim() || !email.trim() || !password) {
      setErrorMsg(
        isId
          ? "Nama lengkap, email, dan password wajib diisi."
          : "Full name, email, and password are required."
      );
      return;
    }
    const hasMinLen = password.length >= 6;
    const hasUpper = /[A-Z]/.test(password);
    const hasNumber = /[0-9]/.test(password);
    const hasSpecial = /[^A-Za-z0-9\s]/.test(password);

    if (!hasMinLen || !hasUpper || !hasNumber || !hasSpecial) {
      setErrorMsg(
        isId
          ? "Password minimal 6 karakter dan wajib mengandung 1 huruf besar, 1 angka, serta 1 karakter spesial."
          : "Password must be at least 6 characters with 1 uppercase letter, 1 number, and 1 special character."
      );
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg(isId ? "Konfirmasi password tidak cocok." : "Password confirmation does not match.");
      return;
    }

    setLoading(true);
    try {
      const cleanEmail = email.trim().toLowerCase();
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: cleanEmail,
          phoneNumber: phoneNumber.trim() || null,
          password,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || "Gagal membuat akun.");
        return;
      }

      // Send OTP for email verification
      await fetch("/api/auth/otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: cleanEmail, purpose: "register" }),
      }).catch(() => {});

      router.push(localePath(`/verify-otp?email=${encodeURIComponent(cleanEmail)}`));
    } catch {
      setErrorMsg("Gagal terhubung ke server.");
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
        <Link href={localePath("/login")} className="text-sm font-semibold text-stone-600 hover:text-[#141414] transition">
          {isId ? "Sudah punya akun? Masuk" : "Already registered? Sign in"}
        </Link>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-md space-y-6">
          <div className="space-y-2 text-center">
            <h1 className="font-['Playfair_Display',Georgia,serif] text-3xl sm:text-4xl font-bold tracking-[-0.02em] text-[#141414]">
              {isId ? `Buat akun ${brandDisplay}` : `Create ${brandDisplay} account`}
            </h1>
            <p className="text-sm text-stone-600">
              {isId
                ? "Daftar dengan email dan password untuk booking meja kerja & kumpulkan poin."
                : "Sign up with your email and password to book coworking desks & earn points."}
            </p>
          </div>

          <form
            onSubmit={handleSubmit}
            className="rounded-xl bg-white border border-stone-200 p-6 sm:p-8 space-y-4"
          >
            {errorMsg && (
              <div className="rounded-lg bg-rose-50 border border-rose-200 px-4 py-3 text-sm font-medium text-rose-700">
                {errorMsg}
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="reg-name" className="block text-sm font-bold text-[#141414]">
                {isId ? "Nama Lengkap" : "Full Name"}
              </label>
              <input
                id="reg-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder={isId ? "Nama sesuai identitas" : "Your full name"}
                className="w-full rounded-lg border border-stone-300 bg-[#FDF8F3]/50 px-4 py-2.5 text-sm text-[#141414] placeholder-stone-400 focus:border-[#141414] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="reg-email" className="block text-sm font-bold text-[#141414]">
                Email
              </label>
              <input
                id="reg-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={isId ? "nama@email.com" : "name@email.com"}
                className="w-full rounded-lg border border-stone-300 bg-[#FDF8F3]/50 px-4 py-2.5 text-sm text-[#141414] placeholder-stone-400 focus:border-[#141414] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="reg-phone" className="block text-sm font-bold text-[#141414]">
                {isId ? "Nomor WhatsApp" : "WhatsApp Number"}{" "}
                <span className="font-normal text-stone-400">({isId ? "opsional" : "optional"})</span>
              </label>
              <input
                id="reg-phone"
                type="tel"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="0812xxxxxxxx"
                className="w-full rounded-lg border border-stone-300 bg-[#FDF8F3]/50 px-4 py-2.5 text-sm text-[#141414] placeholder-stone-400 focus:border-[#141414] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="reg-password" className="block text-sm font-bold text-[#141414]">
                Password
              </label>
              <div className="relative">
                <input
                  id="reg-password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    isId
                      ? "Min. 6 karakter, huruf besar, angka & simbol"
                      : "Min. 6 chars, uppercase, number & symbol"
                  }
                  className="w-full rounded-lg border border-stone-300 bg-[#FDF8F3]/50 px-4 py-2.5 pr-11 text-sm text-[#141414] placeholder-stone-400 focus:border-[#141414] focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? (isId ? "Sembunyikan password" : "Hide password") : (isId ? "Lihat password" : "Show password")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 p-1 cursor-pointer"
                >
                  {showPassword ? (
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88" />
                    </svg>
                  ) : (
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                  )}
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5 pt-1 text-[11px]">
                {[
                  { ok: password.length >= 6, label: isId ? "Min. 6 karakter" : "Min. 6 characters" },
                  { ok: /[A-Z]/.test(password), label: isId ? "1 huruf besar (A-Z)" : "1 uppercase (A-Z)" },
                  { ok: /[0-9]/.test(password), label: isId ? "1 angka (0-9)" : "1 number (0-9)" },
                  { ok: /[^A-Za-z0-9\s]/.test(password), label: isId ? "1 karakter spesial" : "1 special char" },
                ].map((rule) => (
                  <span
                    key={rule.label}
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 transition-colors ${
                      rule.ok
                        ? "border-emerald-400 bg-emerald-50 font-semibold text-emerald-700"
                        : "border-stone-200 bg-stone-50/70 text-stone-500"
                    }`}
                  >
                    <span
                      className={`inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full text-[9px] font-bold ${
                        rule.ok ? "bg-emerald-600 text-white" : "bg-stone-300 text-white"
                      }`}
                    >
                      {rule.ok ? "✓" : ""}
                    </span>
                    {rule.label}
                  </span>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="reg-confirm" className="block text-sm font-bold text-[#141414]">
                {isId ? "Konfirmasi Password" : "Confirm Password"}
              </label>
              <div className="relative">
                <input
                  id="reg-confirm"
                  type={showConfirmPassword ? "text" : "password"}
                  required
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder={isId ? "Ulangi password" : "Repeat password"}
                  className="w-full rounded-lg border border-stone-300 bg-[#FDF8F3]/50 px-4 py-2.5 pr-11 text-sm text-[#141414] placeholder-stone-400 focus:border-[#141414] focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((v) => !v)}
                  aria-label={showConfirmPassword ? (isId ? "Sembunyikan konfirmasi password" : "Hide confirm password") : (isId ? "Lihat konfirmasi password" : "Show confirm password")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 p-1 cursor-pointer"
                >
                  {showConfirmPassword ? (
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88" />
                    </svg>
                  ) : (
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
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
              {loading ? "Mendaftarkan..." : "Buat Akun"}
            </button>

            <div className="relative flex items-center py-1">
              <div className="grow border-t border-stone-200" />
              <span className="shrink mx-3 text-[11px] font-semibold uppercase tracking-wider text-stone-400">
                atau
              </span>
              <div className="grow border-t border-stone-200" />
            </div>

            <a
              href="/api/auth/google"
              className="w-full rounded-full border border-stone-300 bg-white py-3 px-4 text-sm font-bold text-[#141414] hover:bg-stone-50 transition flex items-center justify-center gap-2.5"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.37 24 12 24Z" />
                <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
                <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.37 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
              </svg>
              <span>Daftar dengan Google</span>
            </a>
          </form>
        </div>
      </main>
    </div>
  );
}
