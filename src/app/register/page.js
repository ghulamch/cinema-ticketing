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

export default function RegisterPage() {
  const router = useRouter();
  const { lang, localePath } = useLang();
  const isId = lang === "id";
  const liveBrand = useLiveBrand();
  const brandDisplay = String(liveBrand.brandName || BRAND.brandName || "Workmora").replace(/cin[eé]mora/gi, "Workmora");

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
    if (password.length < 6) {
      setErrorMsg(isId ? "Password minimal terdiri dari 6 karakter." : "Password must be at least 6 characters.");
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
        <Link href={localePath("/")} className="flex items-center gap-2.5">
          <BrandMark />
          <span className="text-lg font-extrabold tracking-tight text-[#141414]">{brandDisplay}</span>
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
                placeholder={isId ? "Minimal 6 karakter" : "Minimum 6 characters"}
                className="w-full rounded-lg border border-stone-300 bg-[#FDF8F3]/50 px-4 py-2.5 text-sm text-[#141414] placeholder-stone-400 focus:border-[#141414] focus:bg-white focus:outline-none"
              />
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
