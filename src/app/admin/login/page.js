"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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

export default function AdminLoginPage() {
  const router = useRouter();
  const liveBrand = useLiveBrand();
  const brandDisplay = String(liveBrand.brandName || BRAND.brandName || "Workmora").replace(/cin[eé]mora/gi, "Workmora");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    if (!email.trim() || !password) {
      setErrorMsg("Email dan password staf wajib diisi.");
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
          portal: "admin",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || "Email atau password staf salah.");
        return;
      }

      if (typeof window !== "undefined") {
        localStorage.setItem("cinepolos_admin_user", JSON.stringify(data.user));
      }
      router.push("/admin");
    } catch {
      setErrorMsg("Gagal terhubung ke server.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FDF8F3] text-[#141414] flex flex-col selection:bg-[#D94E32]/15 selection:text-[#141414]">
      <header className="w-full border-b border-stone-200/80 px-4 sm:px-8 lg:px-12 py-4 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5">
          <BrandMark />
          <span className="text-lg font-extrabold tracking-tight text-[#141414]">{brandDisplay}</span>
        </Link>
        <Link href="/" className="text-sm font-semibold text-stone-600 hover:text-[#141414] transition">
          ← Beranda
        </Link>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md space-y-6">
          <div className="space-y-2 text-center">
            <h1 className="font-['Playfair_Display',Georgia,serif] text-3xl sm:text-4xl font-bold tracking-[-0.02em] text-[#141414]">
              Portal Manajemen
            </h1>
            <p className="text-sm text-stone-600">
              Masuk dengan akun Admin, Officer, atau Kasir menggunakan email dan password.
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
              <label htmlFor="admin-email" className="block text-sm font-bold text-[#141414]">
                Email Staf
              </label>
              <input
                id="admin-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@workmora.id"
                className="w-full rounded-lg border border-stone-300 bg-[#FDF8F3]/50 px-4 py-3 text-sm text-[#141414] placeholder-stone-400 focus:border-[#141414] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="admin-password" className="block text-sm font-bold text-[#141414]">
                Password
              </label>
              <input
                id="admin-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan password staf"
                className="w-full rounded-lg border border-stone-300 bg-[#FDF8F3]/50 px-4 py-3 text-sm text-[#141414] placeholder-stone-400 focus:border-[#141414] focus:bg-white focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-full bg-[#D94E32] py-3.5 text-sm font-bold text-white hover:bg-[#c44228] transition disabled:opacity-50"
            >
              {loading ? "Memproses..." : "Masuk ke Dashboard"}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
