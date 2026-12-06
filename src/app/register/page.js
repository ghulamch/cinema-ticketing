"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BRAND, BRAND_SHORT_PARTS, ACCENT_COLOR, AMBIENT_BG, getFooterBrandDisplay } from "@/lib/brand";
import { useLiveBrand } from "@/lib/useLiveBrand";

export default function RegisterPage() {
  const router = useRouter();
  const liveBrand = useLiveBrand();
  const footerBrand = getFooterBrandDisplay(liveBrand);
  const [fullName, setFullName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [email, setEmail] = useState("");
  const [gender, setGender] = useState("Pria");
  const [birthDate, setBirthDate] = useState("");
  const [pin, setPin] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!fullName || !phoneNumber || !email || !/^\d{6}$/.test(pin)) {
      alert(`Harap lengkapi semua data pendaftaran ${BRAND.brandShort} termasuk PIN 6 digit angka.`);
      return;
    }
    setIsLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, phoneNumber, email, gender, birthDate, pin }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        alert(data.error || "Gagal membuat akun.");
      } else {
        // Kirim OTP ke email yang baru didaftarkan lalu arahkan ke verifikasi OTP
        const otpRes = await fetch("/api/auth/otp/send", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ identifier: email, purpose: "register" }),
        });
        const otpData = await otpRes.json();
        if (typeof window !== "undefined") {
          sessionStorage.setItem(
            "cinepolos_pending_otp",
            JSON.stringify({
              email: otpData.email || email,
              identifier: email,
              previewCode: otpData.previewCode || "",
            })
          );
        }
        router.push("/verify-otp");
      }
    } catch {
      alert(`Akun ${BRAND.brandShort} berhasil dibuat! Silakan masuk dengan nomor telepon kamu.`);
      router.push("/login");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div style={AMBIENT_BG} className="min-h-screen text-slate-800 flex flex-col justify-between">
      {/* Top Navbar: Minimalist Brand Logo */}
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

      {/* Main Centered Register Section */}
      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-[420px]">
          {/* Back Button & Heading above card */}
          <div className="mb-4 flex items-center gap-2.5">
            <Link
              href="/login"
              className="flex h-8 w-8 items-center justify-center rounded-full text-slate-700 hover:bg-slate-200/60 transition"
              aria-label="Kembali ke Halaman Login"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                <path d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
            </Link>
            <h1 className="text-base sm:text-lg font-bold text-slate-800">
              Buat akun {BRAND_SHORT_PARTS.prefix}{BRAND_SHORT_PARTS.dot}{BRAND_SHORT_PARTS.suffix} kamu
            </h1>
          </div>

          {/* Register Card */}
          <div className="rounded-2xl bg-white p-6 sm:p-7 shadow-[0_4px_24px_var(--brand-accent-shadow)] border border-slate-100">
            <form onSubmit={handleSubmit} className="space-y-3.5">
              {/* Nama Panjang Input */}
              <div>
                <label htmlFor="reg-name" className="block text-[11px] font-semibold text-slate-600 mb-1.5">
                  Nama Lengkap
                </label>
                <input
                  id="reg-name"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Contoh: Budi Santoso"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-3 text-xs sm:text-[13px] text-slate-900 placeholder-slate-400 focus:border-[var(--brand-accent)] focus:ring-1 focus:ring-[var(--brand-accent)] focus:outline-none transition"
                  required
                />
              </div>

              {/* Nomor Telepon Input */}
              <div>
                <label htmlFor="reg-phone" className="block text-[11px] font-semibold text-slate-600 mb-1.5">
                  Nomor Telepon
                </label>
                <input
                  id="reg-phone"
                  type="tel"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="Contoh: 081234567890"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-3 text-xs sm:text-[13px] text-slate-900 placeholder-slate-400 focus:border-[var(--brand-accent)] focus:ring-1 focus:ring-[var(--brand-accent)] focus:outline-none transition"
                  required
                />
              </div>

              {/* Email Input */}
              <div>
                <label htmlFor="reg-email" className="block text-[11px] font-semibold text-slate-600 mb-1.5">
                  Email
                </label>
                <input
                  id="reg-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Contoh: budi@email.com"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-3 text-xs sm:text-[13px] text-slate-900 placeholder-slate-400 focus:border-[var(--brand-accent)] focus:ring-1 focus:ring-[var(--brand-accent)] focus:outline-none transition"
                  required
                />
              </div>

              {/* Jenis Kelamin Box */}
              <div className="rounded-xl border border-slate-200 p-3 text-xs">
                <span className="block text-[11px] font-semibold text-slate-500 mb-2">
                  Jenis kelamin
                </span>
                <div className="flex items-center gap-6">
                  <label className="flex items-center gap-2 cursor-pointer font-medium text-slate-700">
                    <input
                      type="radio"
                      name="gender"
                      value="Pria"
                      checked={gender === "Pria"}
                      onChange={(e) => setGender(e.target.value)}
                      className="h-3.5 w-3.5 accent-[var(--brand-accent)] cursor-pointer"
                    />
                    <span>Pria</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer font-medium text-slate-700">
                    <input
                      type="radio"
                      name="gender"
                      value="Wanita"
                      checked={gender === "Wanita"}
                      onChange={(e) => setGender(e.target.value)}
                      className="h-3.5 w-3.5 accent-[var(--brand-accent)] cursor-pointer"
                    />
                    <span>Wanita</span>
                  </label>
                </div>
              </div>

              {/* Tanggal Lahir Input */}
              <div>
                <label htmlFor="reg-dob" className="block text-[11px] font-semibold text-slate-600 mb-1.5">
                  Tanggal Lahir
                </label>
                <div className="relative">
                  <input
                    id="reg-dob"
                    type="date"
                    value={birthDate}
                    onChange={(e) => setBirthDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs sm:text-[13px] text-slate-800 placeholder-slate-400 focus:border-[var(--brand-accent)] focus:ring-1 focus:ring-[var(--brand-accent)] focus:outline-none transition"
                  />
                </div>
              </div>

              {/* PIN 6 Digit */}
              <div>
                <label htmlFor="reg-pin" className="block text-[11px] font-semibold text-slate-600 mb-1.5">
                  Buat PIN (6 digit angka)
                </label>
                <input
                  id="reg-pin"
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="Buat PIN (6 digit angka)"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs sm:text-[13px] text-slate-800 placeholder-slate-400 focus:border-[var(--brand-accent)] focus:ring-1 focus:ring-[var(--brand-accent)] focus:outline-none transition"
                />
              </div>

              {/* Submit Button */}
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full rounded-full bg-[#18181B] hover:bg-[#27272A] py-3 text-xs sm:text-[13px] font-semibold text-white shadow-xs transition active:scale-[0.99] disabled:opacity-50"
                >
                  {isLoading ? "Memproses..." : "Lanjut"}
                </button>
              </div>
            </form>
          </div>

          {/* Bottom Link: Login */}
          <div className="mt-4 text-center text-xs text-slate-500">
            <span>Sudah punya akun? </span>
            <Link
              href="/login"
              className="font-bold text-[var(--brand-accent)] hover:underline"
            >
              Masuk di sini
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
