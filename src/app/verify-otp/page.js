"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BRAND, AMBIENT_BG } from "@/lib/brand";
import { useLiveBrand } from "@/lib/useLiveBrand";

export default function VerifyOtpPage() {
  const router = useRouter();
  const liveBrand = useLiveBrand();
  const [email, setEmail] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [digits, setDigits] = useState(["", "", "", "", "", ""]);
  const [secondsLeft, setSecondsLeft] = useState(300);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [previewCode, setPreviewCode] = useState("");
  const inputRefs = useRef([]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const raw = sessionStorage.getItem("cinepolos_pending_otp");
    if (!raw) {
      router.replace("/login");
      return;
    }
    try {
      const parsed = JSON.parse(raw);
      setEmail(parsed.email || "");
      setIdentifier(parsed.identifier || parsed.email || "");
      setPreviewCode(parsed.previewCode || "");
      setTimeout(() => inputRefs.current[0]?.focus(), 80);
    } catch {
      router.replace("/login");
    }
  }, [router]);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [secondsLeft]);

  const formatTimer = (sec) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  const submitOtp = async (codeStr) => {
    if (!email || codeStr.length !== 6 || isVerifying) return;
    setIsVerifying(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code: codeStr }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || "Kode OTP tidak valid.");
        setDigits(["", "", "", "", "", ""]);
        setTimeout(() => inputRefs.current[0]?.focus(), 50);
      } else {
        if (typeof window !== "undefined") {
          localStorage.setItem("cinepolos_user", JSON.stringify(data.user));
          localStorage.setItem("mtixx_user", JSON.stringify(data.user));
          sessionStorage.removeItem("cinepolos_pending_otp");
        }
        router.push("/");
      }
    } catch {
      setErrorMsg("Koneksi terputus. Silakan coba lagi.");
    } finally {
      setIsVerifying(false);
    }
  };

  const handleDigitChange = (idx, val) => {
    const clean = val.replace(/\D/g, "");
    if (!clean) {
      const next = [...digits];
      next[idx] = "";
      setDigits(next);
      return;
    }

    if (clean.length > 1) {
      const pasted = clean.slice(0, 6).split("");
      const next = ["", "", "", "", "", ""];
      pasted.forEach((ch, i) => {
        next[i] = ch;
      });
      setDigits(next);
      const focusIdx = Math.min(5, pasted.length - 1);
      inputRefs.current[focusIdx]?.focus();
      if (pasted.length === 6) {
        submitOtp(next.join(""));
      }
      return;
    }

    const next = [...digits];
    next[idx] = clean;
    setDigits(next);
    setErrorMsg("");

    if (idx < 5) {
      inputRefs.current[idx + 1]?.focus();
    } else if (next.every((d) => d !== "")) {
      submitOtp(next.join(""));
    }
  };

  const handleKeyDown = (idx, e) => {
    if (e.key === "Backspace" && !digits[idx] && idx > 0) {
      inputRefs.current[idx - 1]?.focus();
    }
  };

  const handleResend = async () => {
    if (!identifier || isResending) return;
    setIsResending(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/auth/otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, purpose: "resend" }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || "Gagal mengirim ulang kode OTP.");
      } else {
        setSecondsLeft(300);
        setDigits(["", "", "", "", "", ""]);
        if (data.previewCode) setPreviewCode(data.previewCode);
        inputRefs.current[0]?.focus();
      }
    } catch {
      setErrorMsg("Gagal terhubung ke server.");
    } finally {
      setIsResending(false);
    }
  };

  return (
    <div style={AMBIENT_BG} className="min-h-screen text-slate-800 flex flex-col justify-between">
      {/* Top Navbar */}
      <header className="w-full px-6 py-4">
        <div className="mx-auto max-w-6xl">
          <Link href="/" className="inline-flex items-baseline gap-1" aria-label="Kembali ke Beranda">
            <span className="text-xl sm:text-2xl font-bold tracking-tight">
              <span style={{ color: "var(--brand-primary)" }}>{liveBrand.brandPrefix || BRAND.brandPrefix}</span>
              <span style={{ color: "var(--brand-accent)" }}>{liveBrand.brandAccent || BRAND.brandAccent}</span>
            </span>
          </Link>
        </div>
      </header>

      {/* Main Centered OTP Card */}
      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-[380px]">
          <div className="mb-4 flex items-center gap-2.5">
            <Link
              href="/login"
              className="flex h-8 w-8 items-center justify-center rounded-full text-slate-700 hover:bg-slate-200/60 transition"
              aria-label="Kembali ke Login"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
            </Link>
            <h1 className="text-base sm:text-lg font-bold text-slate-800">Verifikasi akun</h1>
          </div>

          <div className="rounded-2xl bg-white p-6 sm:p-7 shadow-[0_4px_24px_rgba(15,23,42,0.06)] border border-slate-100 text-center space-y-5">
            <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed">
              Masukkan kode verifikasi yang dikirim ke{" "}
              <strong className="text-slate-900 font-semibold break-all">{email || "..."}</strong> melalui{" "}
              <span className="font-medium text-slate-800">Email</span>
            </p>

            {/* 6 OTP Boxes */}
            <div className="flex items-center justify-center gap-2 sm:gap-2.5">
              {digits.map((digit, idx) => (
                <input
                  key={idx}
                  ref={(el) => {
                    inputRefs.current[idx] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={digit}
                  onChange={(e) => handleDigitChange(idx, e.target.value)}
                  onKeyDown={(e) => handleKeyDown(idx, e)}
                  disabled={isVerifying}
                  className={`w-10 h-11 sm:w-11 sm:h-12 rounded-xl border text-center text-base font-bold text-slate-900 tabular-nums transition focus:outline-none ${
                    errorMsg
                      ? "border-rose-400 bg-rose-50/40"
                      : digit
                      ? "border-slate-900 bg-white"
                      : "border-slate-200 bg-slate-50/50 focus:border-slate-900 focus:bg-white"
                  }`}
                  aria-label={`Digit OTP ${idx + 1}`}
                />
              ))}
            </div>

            {errorMsg && (
              <p className="text-xs font-medium text-rose-600">{errorMsg}</p>
            )}

            {previewCode && (
              <div className="rounded-xl bg-amber-50 border border-amber-200/80 px-3 py-2 text-[11px] text-amber-900">
                Mode Dev (Email Preview): Kode OTP Anda{" "}
                <strong className="font-bold tracking-wider">{previewCode}</strong>
              </div>
            )}

            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-600 tabular-nums">
                {secondsLeft > 0 ? formatTimer(secondsLeft) : "Kode kedaluwarsa"}
              </div>

              <button
                type="button"
                onClick={handleResend}
                disabled={isResending || secondsLeft > 270}
                className="text-xs font-semibold text-[var(--brand-accent)] hover:underline disabled:opacity-40 disabled:no-underline"
              >
                {isResending
                  ? "Mengirim ulang..."
                  : secondsLeft > 270
                    ? `Kirim ulang tersedia dalam ${secondsLeft - 270}d`
                    : "Kirim ulang kode OTP"}
              </button>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-3.5 py-2.5 text-[11px] text-slate-600 leading-relaxed text-left">
              <strong className="text-slate-800">Tidak menemukan email di Kotak Masuk?</strong> Periksa folder{" "}
              <span className="font-semibold text-slate-800">Spam / Junk / Promosi</span>, lalu tandai email dari{" "}
              <span className="font-semibold text-slate-800">{liveBrand.brandName || BRAND.brandName}</span> sebagai{" "}
              <em>Bukan Spam</em> agar kode berikutnya langsung masuk ke Kotak Masuk utama.
            </div>

            <button
              type="button"
              disabled={digits.some((d) => d === "") || isVerifying}
              onClick={() => submitOtp(digits.join(""))}
              className="w-full rounded-full bg-[#18181B] hover:bg-[#27272A] py-2.5 text-xs font-semibold text-white transition disabled:opacity-40"
            >
              {isVerifying ? "Memverifikasi..." : "Verifikasi"}
            </button>
          </div>
        </div>
      </main>

      <div className="h-8" />
    </div>
  );
}
