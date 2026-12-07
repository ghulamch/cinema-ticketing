"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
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

function VerifyOtpInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { localePath } = useLang();
  const liveBrand = useLiveBrand();
  const brandDisplay = String(liveBrand.brandName || BRAND.brandName || "Workmora").replace(/cin[eé]mora/gi, "Workmora");

  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [infoMsg, setInfoMsg] = useState("");

  useEffect(() => {
    const qEmail = searchParams.get("email");
    if (qEmail) setEmail(qEmail);
  }, [searchParams]);

  const handleVerify = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    if (!email.trim() || code.trim().length !== 6) {
      setErrorMsg("Masukkan email dan 6 digit kode OTP.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase(), code: code.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || "Kode OTP salah atau kedaluwarsa.");
        return;
      }
      if (typeof window !== "undefined") {
        localStorage.setItem("cinepolos_user", JSON.stringify(data.user));
        localStorage.setItem("mtixx_user", JSON.stringify(data.user));
      }
      router.push(localePath("/"));
    } catch {
      setErrorMsg("Gagal terhubung ke server.");
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (!email.trim() || resending) return;
    setResending(true);
    setErrorMsg("");
    setInfoMsg("");
    try {
      const res = await fetch("/api/auth/otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase(), purpose: "login" }),
      });
      const data = await res.json();
      if (data.success) {
        setInfoMsg("Kode OTP baru telah dikirim ke email Anda.");
      } else {
        setErrorMsg(data.error || "Gagal mengirim ulang OTP.");
      }
    } catch {
      setErrorMsg("Gagal mengirim ulang OTP.");
    } finally {
      setResending(false);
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
              Verifikasi Email
            </h1>
            <p className="text-sm text-stone-600">
              Masukkan 6 digit kode OTP yang kami kirimkan ke kotak masuk email Anda.
            </p>
          </div>

          <form
            onSubmit={handleVerify}
            className="rounded-xl bg-white border border-stone-200 p-6 sm:p-8 space-y-4"
          >
            {errorMsg && (
              <div className="rounded-lg bg-rose-50 border border-rose-200 px-4 py-3 text-sm font-medium text-rose-700">
                {errorMsg}
              </div>
            )}
            {infoMsg && (
              <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm font-medium text-emerald-700">
                {infoMsg}
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="otp-email" className="block text-sm font-bold text-[#141414]">
                Email
              </label>
              <input
                id="otp-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@email.com"
                className="w-full rounded-lg border border-stone-300 bg-[#FDF8F3]/50 px-4 py-2.5 text-sm text-[#141414] focus:border-[#141414] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="otp-code" className="block text-sm font-bold text-[#141414]">
                Kode OTP
              </label>
              <input
                id="otp-code"
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                placeholder="000000"
                className="w-full rounded-lg border border-stone-300 bg-[#FDF8F3]/50 px-4 py-3 text-center font-mono text-xl tracking-[0.45em] text-[#141414] focus:border-[#141414] focus:bg-white focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-full bg-[#D94E32] py-3.5 text-sm font-bold text-white hover:bg-[#c44228] transition disabled:opacity-50"
            >
              {loading ? "Memverifikasi..." : "Verifikasi & Masuk"}
            </button>

            <div className="text-center pt-1">
              <button
                type="button"
                disabled={resending}
                onClick={handleResend}
                className="text-xs font-bold text-[#D94E32] hover:underline disabled:opacity-50"
              >
                {resending ? "Mengirim..." : "Kirim ulang kode OTP"}
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}

export default function VerifyOtpPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#FDF8F3]" />}>
      <VerifyOtpInner />
    </Suspense>
  );
}
