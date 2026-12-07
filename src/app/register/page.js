"use client";

import { useState } from "react";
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
  const brandDisplay = String(liveBrand.brandName || BRAND.brandName || "Studyholic").replace(/cin[eé]mora|workmora/gi, "Studyholic");

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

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
          <img src="/logo_studyholic.svg" alt={brandDisplay} className="h-8 sm:h-9 w-auto" />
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
              <input
                id="reg-password"
                type="password"
                required
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={
                  isId
                    ? "Min. 6 karakter, huruf besar, angka & simbol"
                    : "Min. 6 chars, uppercase, number & symbol"
                }
                className="w-full rounded-lg border border-stone-300 bg-[#FDF8F3]/50 px-4 py-2.5 text-sm text-[#141414] placeholder-stone-400 focus:border-[#141414] focus:bg-white focus:outline-none"
              />
              <div className="grid grid-cols-2 gap-1.5 pt-1 text-[11px]">
                <span className={password.length >= 6 ? "font-semibold text-emerald-700" : "text-stone-500"}>
                  {password.length >= 6 ? "✓" : "•"} {isId ? "Min. 6 karakter" : "Min. 6 characters"}
                </span>
                <span className={/[A-Z]/.test(password) ? "font-semibold text-emerald-700" : "text-stone-500"}>
                  {/[A-Z]/.test(password) ? "✓" : "•"} {isId ? "1 huruf besar (A-Z)" : "1 uppercase (A-Z)"}
                </span>
                <span className={/[0-9]/.test(password) ? "font-semibold text-emerald-700" : "text-stone-500"}>
                  {/[0-9]/.test(password) ? "✓" : "•"} {isId ? "1 angka (0-9)" : "1 number (0-9)"}
                </span>
                <span className={/[^A-Za-z0-9\s]/.test(password) ? "font-semibold text-emerald-700" : "text-stone-500"}>
                  {/[^A-Za-z0-9\s]/.test(password) ? "✓" : "•"} {isId ? "1 karakter spesial" : "1 special char"}
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="reg-confirm" className="block text-sm font-bold text-[#141414]">
                {isId ? "Konfirmasi Password" : "Confirm Password"}
              </label>
              <input
                id="reg-confirm"
                type="password"
                required
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder={isId ? "Ulangi password" : "Repeat password"}
                className="w-full rounded-lg border border-stone-300 bg-[#FDF8F3]/50 px-4 py-2.5 text-sm text-[#141414] placeholder-stone-400 focus:border-[#141414] focus:bg-white focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-full bg-[#D94E32] py-3.5 text-sm font-bold text-white hover:bg-[#c44228] transition disabled:opacity-50"
            >
              {loading
                ? isId ? "Mendaftarkan..." : "Creating account..."
                : isId ? "Buat Akun" : "Create Account"}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
