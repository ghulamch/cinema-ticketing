"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLang } from "@/lib/i18n";
import wilayahData from "@/data/wilayah.json";
import { BRAND } from "@/lib/brand";
import { useLiveBrand } from "@/lib/useLiveBrand";

function SearchableDropdown({ label, value, options, onChange, placeholder = "Cari..." }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef(null);

  useEffect(() => {
    const onOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => o.name.toLowerCase().includes(q));
  }, [options, query]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((prev) => !prev);
          setQuery("");
        }}
        className="w-full rounded-xl bg-white border border-slate-200/90 px-4 py-2.5 text-left flex items-center justify-between gap-2 hover:border-slate-300 transition"
      >
        <div className="min-w-0">
          <span className="block text-[10px] font-semibold text-slate-500 mb-0.5">{label}</span>
          <span className="block text-sm font-medium text-slate-900 truncate">{value || "-"}</span>
        </div>
        <span className="text-[10px] text-slate-400 shrink-0">{open ? "▲" : "▼"}</span>
      </button>

      {open && (
        <div className="absolute left-0 right-0 mt-1.5 rounded-2xl bg-white border border-slate-200 shadow-2xl z-50 overflow-hidden">
          <div className="p-2 border-b border-slate-100 bg-slate-50/70">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={placeholder}
              autoFocus
              className="w-full rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs text-[#141414] focus:outline-none focus:border-[#D94E32]"
            />
          </div>
          <div className="max-h-56 overflow-y-auto p-1.5 space-y-0.5">
            {filtered.length > 0 ? (
              filtered.map((opt) => {
                const active = opt.name === value;
                return (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => {
                      onChange(opt.name);
                      setOpen(false);
                    }}
                    className={`w-full rounded-xl px-3 py-2 text-left text-xs flex items-center justify-between transition ${
                      active
                        ? "bg-[#D94E32]/10 text-[#D94E32] font-bold"
                        : "text-stone-700 hover:bg-stone-100 font-medium"
                    }`}
                  >
                    <span className="truncate">{opt.name}</span>
                    {active && <span className="text-[#D94E32] text-xs">✓</span>}
                  </button>
                );
              })
            ) : (
              <p className="py-4 text-center text-xs text-stone-400">Tidak ditemukan</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function ProfileHubPage() {
  const router = useRouter();
  const { lang, setLang, t, localePath } = useLang();
  const [viewMode, setViewMode] = useState("hub"); // "hub" | "edit" | "security"
  const [langModalOpen, setLangModalOpen] = useState(false);

  // Security / Change PIN state
  const [pinStep, setPinStep] = useState("otp"); // "otp" | "new_pin"
  const [otpCode, setOtpCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpSending, setOtpSending] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);
  const [otpError, setOtpError] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [pinSaving, setPinSaving] = useState(false);
  const [pinError, setPinError] = useState("");
  const [pinSuccess, setPinSuccess] = useState("");

  const [userId, setUserId] = useState(null);
  const [fullName, setFullName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [email, setEmail] = useState("");
  const [editingEmail, setEditingEmail] = useState(false);
  const [gender, setGender] = useState("Pria");
  const [birthDate, setBirthDate] = useState("");
  const birthDateRef = useRef(null);
  const [address, setAddress] = useState("");
  const [province, setProvince] = useState(wilayahData[0]?.name || "JAWA TIMUR");
  const [city, setCity] = useState(wilayahData[0]?.cities?.[0]?.name || "KABUPATEN SIDOARJO");
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState("");
  const [profileError, setProfileError] = useState("");
  const [showNewPin, setShowNewPin] = useState(false);
  const [showConfirmPin, setShowConfirmPin] = useState(false);
  const [pointsBalance, setPointsBalance] = useState(0);

  const availableCitiesForProvince = useMemo(() => {
    const found = wilayahData.find((p) => p.name === province);
    return found ? found.cities : [];
  }, [province]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("mode") === "edit") {
      setViewMode("edit");
    }
    const raw = localStorage.getItem("cinepolos_user") || localStorage.getItem("mtixx_user");
    if (!raw) {
      router.replace("/login");
      return;
    }
    try {
      const parsed = JSON.parse(raw);
      setUserId(parsed.id);
      setFullName(parsed.fullName || "");
      setPhoneNumber(parsed.phoneNumber || "");
      setPointsBalance(Number(parsed.pointsBalance || 0));
      setEmail(parsed.email || "");
      const applyDomicile = (cityName) => {
        if (!cityName) return;
        const target = cityName.trim().toUpperCase();
        for (const prov of wilayahData) {
          const match = prov.cities.find(
            (c) => c.name.toUpperCase() === target || c.name.toUpperCase().includes(target)
          );
          if (match) {
            setProvince(prov.name);
            setCity(match.name);
            return;
          }
        }
      };

      if (parsed.city) applyDomicile(parsed.city);

      if (parsed.id) {
        fetch(`/api/auth/profile?userId=${parsed.id}`, { cache: "no-store" })
          .then((r) => r.json())
          .then((res) => {
            if (res.success && res.profile) {
              const p = res.profile;
              setFullName(p.name || parsed.fullName || "");
              setPhoneNumber(p.phone_number || parsed.phoneNumber || "");
              setEmail(p.email || parsed.email || "");
              if (p.gender) setGender(p.gender);
              if (p.birth_date) setBirthDate(String(p.birth_date).slice(0, 10));
              if (p.address) setAddress(p.address);
              if (p.province) setProvince(p.province);
              if (p.city) setCity(p.city);
              setPointsBalance(Number(p.points_balance || 0));
            }
          })
          .catch(() => {});
      }
    } catch {
      router.replace("/login");
    }
  }, [router]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!userId || saving) return;
    setSaving(true);
    setSavedNotice("");
    setProfileError("");
    try {
      const res = await fetch("/api/auth/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          email,
          gender,
          birthDate,
          address,
          province,
          city,
        }),
      });
      if (res.status === 401) {
        if (typeof window !== "undefined") {
          localStorage.removeItem("cinepolos_user");
          localStorage.removeItem("mtixx_user");
        }
        router.replace("/login");
        return;
      }
      const data = await res.json();
      if (!res.ok || !data.success) {
        setProfileError(data.error || "Gagal memperbarui profil.");
        return;
      }
      if (typeof window !== "undefined") {
        localStorage.setItem("cinepolos_user", JSON.stringify(data.user));
        localStorage.setItem("mtixx_user", JSON.stringify(data.user));
        if (data.user.city) {
          localStorage.setItem("cinepolos_city", data.user.city.toUpperCase());
        }
      }
      setSavedNotice(lang === "en" ? "Profile updated." : "Profil berhasil diperbarui.");
      setEditingEmail(false);
    } catch {
      setProfileError("Gagal terhubung ke server.");
    } finally {
      setSaving(false);
    }
  };

  const initials = (fullName || "CP")
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

  return (
    <div className="min-h-screen bg-[#FDF8F3] text-[#141414] flex flex-col pb-16 selection:bg-[#D94E32]/15 selection:text-[#141414]">
      <header className="sticky top-0 z-40 bg-[#FDF8F3] border-b border-stone-200/80">
        <div className="w-full flex items-center justify-between px-4 sm:px-8 lg:px-12 xl:px-16 py-3.5">
          <Link href={localePath("/")} className="flex items-center">
            <img src="/logo_studyholic.svg" alt="Studyholic" className="h-8 sm:h-9 w-auto" />
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-stone-600">
            <Link href={localePath("/ruang")} className="hover:text-[#141414]">
              Booking Meja
            </Link>
            <Link href={localePath("/pesanan")} className="hover:text-[#141414]">
              Pesanan Saya
            </Link>
          </nav>

          <span className="rounded-full border border-stone-300 bg-white px-4 py-1.5 text-xs font-bold text-[#141414]">
            {fullName?.split(" ")[0] || "Member"}
          </span>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-2xl px-4 py-8 space-y-6">
        {viewMode !== "hub" && (
          <div className="text-xs text-stone-500">
            <button type="button" onClick={() => setViewMode("hub")} className="hover:underline cursor-pointer">
              {lang === "id" ? "Profil Saya" : "My Profile"}
            </button>{" "}
            /{" "}
            <strong className="text-[#141414]">
              {viewMode === "security"
                ? lang === "id" ? "Keamanan Akun" : "Account Security"
                : t.editProfile}
            </strong>
          </div>
        )}

        {viewMode === "hub" ? (
          <>
            <div className="space-y-1">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#D94E32]">
                Studyholic Account
              </p>
              <h1 className="font-['Playfair_Display',Georgia,serif] text-3xl font-bold text-[#141414]">
                {lang === "id" ? "Profil Saya" : "My Profile"}
              </h1>
            </div>

            {/* User Header Row */}
            <div className="flex items-center justify-between rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-12 h-12 rounded-full bg-[#141414] text-white font-bold text-sm flex items-center justify-center shrink-0">
                  {initials}
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-bold text-[#141414] truncate">
                    {fullName || "Member Studyholic"}
                  </h2>
                  <p className="text-xs text-stone-500 truncate">{email || phoneNumber || "-"}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setViewMode("edit")}
                className="rounded-full border border-stone-200 bg-[#FDF8F3] px-4 py-1.5 text-xs font-bold text-[#141414] hover:border-[#D94E32] hover:text-[#D94E32] transition cursor-pointer"
                title={t.editProfile}
              >
                {lang === "id" ? "Ubah Profil" : "Edit Profile"}
              </button>
            </div>

            {/* Poin Saya Card */}
            <div className="rounded-2xl border border-[#D94E32]/25 bg-white p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#D94E32]">
                  {lang === "id" ? "Poin Saya" : "My Points"}
                </p>
                <p className="font-['Playfair_Display',Georgia,serif] text-3xl font-bold text-[#141414] tabular-nums">
                  Rp{Number(pointsBalance || 0).toLocaleString("id-ID")}
                </p>
                <p className="text-xs text-stone-500">
                  {lang === "id"
                    ? "10% dari setiap pembayaran non-poin masuk sebagai saldo poin Rupiah dan bisa langsung dipakai saat booking meja."
                    : "Earn 10% of non-point payments as Rupiah points and redeem directly at desk checkout."}
                </p>
              </div>
              <Link
                href={localePath("/ruang")}
                className="shrink-0 inline-flex items-center justify-center rounded-full bg-[#D94E32] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#c44228] transition"
              >
                {lang === "id" ? "Gunakan Poin" : "Redeem Points"}
              </Link>
            </div>

            {/* Pengaturan */}
            <div className="space-y-2 pb-4 border-b border-slate-200/80">
              <h3 className="text-xs font-semibold text-slate-500">{t.settings}</h3>
              <button
                type="button"
                onClick={() => {
                  setPinStep("otp");
                  setOtpCode("");
                  setOtpSent(false);
                  setOtpError("");
                  setNewPin("");
                  setConfirmPin("");
                  setPinError("");
                  setPinSuccess("");
                  setViewMode("security");
                }}
                className="w-full py-2.5 flex items-center gap-3 text-left text-xs font-semibold text-slate-800 hover:text-slate-950"
              >
                <span className="w-8 h-8 rounded-full bg-slate-200/70 flex items-center justify-center text-slate-600">
                  <i className="fi fi-rr-key text-sm leading-none" aria-hidden="true" />
                </span>
                <span>{lang === "id" ? "Keamanan akun (Ganti PIN)" : "Account security (Change PIN)"}</span>
              </button>

              <button
                type="button"
                onClick={() => setLangModalOpen(true)}
                className="w-full py-2.5 flex items-center justify-between text-left text-xs font-semibold text-slate-800 hover:text-slate-950"
              >
                <span className="flex items-center gap-3">
                  <span className="w-8 h-8 rounded-full bg-slate-200/70 flex items-center justify-center text-slate-600">
                    <i className="fi fi-rr-globe text-sm leading-none" aria-hidden="true" />
                  </span>
                  <span>{t.language}</span>
                </span>
                <span className="text-[11px] font-bold text-[var(--brand-primary)] uppercase">
                  {lang === "id" ? "Indonesia" : "English"}
                </span>
              </button>
            </div>

            {/* Lainnya */}
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-slate-500">{t.others}</h3>
              {[
                { icon: "fi-rr-document", label: t.terms, href: "/syarat-penggunaan" },
                { icon: "fi-rr-interrogation", label: t.helpCenter, href: "/pusat-bantuan" },
                { icon: "fi-rr-info", label: t.privacyPolicy, href: "/kebijakan-privasi" },
              ].map((item) => (
                <Link
                  key={item.label}
                  href={localePath(item.href)}
                  className="py-2 flex items-center gap-3 text-xs font-semibold text-slate-700 hover:text-slate-950 transition"
                >
                  <span className="w-8 h-8 rounded-full bg-slate-200/70 flex items-center justify-center text-slate-600">
                    <i className={`fi ${item.icon} text-sm leading-none`} aria-hidden="true" />
                  </span>
                  <span>{item.label}</span>
                </Link>
              ))}
            </div>

            {/* Keluar Akun */}
            <div className="pt-2">
              <button
                type="button"
                onClick={async () => {
                  await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
                  if (typeof window !== "undefined") {
                    localStorage.removeItem("cinepolos_user");
                    localStorage.removeItem("mtixx_user");
                  }
                  router.push(localePath("/"));
                }}
                className="w-full py-3 px-4 rounded-2xl border border-rose-200 bg-rose-50/80 hover:bg-rose-100/80 text-rose-700 text-xs font-bold flex items-center justify-center gap-2 transition active:scale-[0.99]"
              >
                <i className="fi fi-rr-sign-out-alt text-sm leading-none" aria-hidden="true" />
                <span>{lang === "id" ? "Keluar dari Akun" : "Log Out"}</span>
              </button>
            </div>
          </>
        ) : viewMode === "security" ? (
          <>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setViewMode("hub")}
                className="w-8 h-8 rounded-full hover:bg-slate-200/60 flex items-center justify-center text-slate-700"
                aria-label="Kembali"
              >
                ←
              </button>
              <h1 className="text-xl font-bold text-slate-900">
                {lang === "id" ? "Ganti PIN" : "Change PIN"}
              </h1>
            </div>

            <div className="rounded-2xl bg-white border border-slate-200/90 p-5 space-y-4">
              {pinStep === "otp" ? (
                <>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {lang === "id"
                      ? `Untuk keamanan akun, kami akan mengirimkan kode OTP 6 digit ke email ${email || "Anda"} sebelum Anda dapat membuat PIN baru.`
                      : `For account security, we will send a 6-digit OTP code to ${email || "your email"} before you can set a new PIN.`}
                  </p>

                  {!otpSent ? (
                    <button
                      type="button"
                      disabled={otpSending || !email}
                      onClick={async () => {
                        setOtpSending(true);
                        setOtpError("");
                        try {
                          const res = await fetch("/api/auth/otp/send", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ email, purpose: "pin_change" }),
                          });
                          const data = await res.json();
                          if (!data.success) {
                            setOtpError(data.error || "Gagal mengirim OTP.");
                          } else {
                            setOtpSent(true);
                          }
                        } catch {
                          setOtpError("Terjadi kesalahan jaringan.");
                        } finally {
                          setOtpSending(false);
                        }
                      }}
                      className="w-full rounded-full bg-slate-900 text-white py-2.5 text-xs font-bold hover:bg-slate-800 disabled:opacity-50 transition"
                    >
                      {otpSending
                        ? lang === "id" ? "Mengirim OTP..." : "Sending OTP..."
                        : lang === "id" ? "Kirim Kode OTP ke Email" : "Send OTP Code to Email"}
                    </button>
                  ) : (
                    <div className="space-y-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          {lang === "id" ? "Masukkan 6 Digit Kode OTP" : "Enter 6-Digit OTP Code"}
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          value={otpCode}
                          onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                          placeholder="000000"
                          className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-center text-base font-bold tracking-[0.4em] text-slate-900 focus:border-[var(--brand-primary)] focus:outline-none"
                        />
                      </div>
                      <button
                        type="button"
                        disabled={otpVerifying || otpCode.length !== 6}
                        onClick={async () => {
                          setOtpVerifying(true);
                          setOtpError("");
                          try {
                            const res = await fetch("/api/auth/otp/verify", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ email, code: otpCode }),
                            });
                            const data = await res.json();
                            if (!data.success) {
                              setOtpError(data.error || "Kode OTP salah atau kedaluwarsa.");
                            } else {
                              setPinStep("new_pin");
                            }
                          } catch {
                            setOtpError("Terjadi kesalahan jaringan.");
                          } finally {
                            setOtpVerifying(false);
                          }
                        }}
                        className="w-full rounded-full bg-[var(--brand-primary)] text-white py-2.5 text-xs font-bold hover:bg-[var(--brand-primary-hover)] disabled:opacity-50 transition"
                      >
                        {otpVerifying
                          ? lang === "id" ? "Memverifikasi..." : "Verifying..."
                          : lang === "id" ? "Verifikasi OTP" : "Verify OTP"}
                      </button>
                    </div>
                  )}

                  {otpError && (
                    <p className="text-xs font-semibold text-red-600">{otpError}</p>
                  )}
                </>
              ) : (
                <>
                  <p className="text-xs font-semibold text-[var(--brand-primary)]">
                    {lang === "id"
                      ? "OTP terverifikasi! Silakan masukkan PIN baru Anda (6 digit angka)."
                      : "OTP verified! Please enter your new 6-digit PIN."}
                  </p>

                  <div className="space-y-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        {lang === "id" ? "PIN Baru (6 digit)" : "New PIN (6 digits)"}
                      </label>
                      <div className="relative">
                        <input
                          type={showNewPin ? "text" : "password"}
                          inputMode="numeric"
                          pattern="[0-9]*"
                          maxLength={6}
                          value={newPin}
                          onChange={(e) => {
                            setNewPin(e.target.value.replace(/\D/g, "").slice(0, 6));
                            if (pinError) setPinError("");
                          }}
                          placeholder="••••••"
                          className="w-full rounded-xl border border-slate-300 px-4 py-2.5 pr-11 text-sm font-bold tracking-[0.3em] text-slate-900 focus:border-[var(--brand-primary)] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPin((v) => !v)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                          aria-label={showNewPin ? "Sembunyikan PIN" : "Lihat PIN"}
                        >
                          <i className={`fi ${showNewPin ? "fi-rr-eye-crossed" : "fi-rr-eye"} text-sm leading-none`} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        {lang === "id" ? "Konfirmasi PIN Baru" : "Confirm New PIN"}
                      </label>
                      <div className="relative">
                        <input
                          type={showConfirmPin ? "text" : "password"}
                          inputMode="numeric"
                          pattern="[0-9]*"
                          maxLength={6}
                          value={confirmPin}
                          onChange={(e) => {
                            setConfirmPin(e.target.value.replace(/\D/g, "").slice(0, 6));
                            if (pinError) setPinError("");
                          }}
                          placeholder="••••••"
                          className="w-full rounded-xl border border-slate-300 px-4 py-2.5 pr-11 text-sm font-bold tracking-[0.3em] text-slate-900 focus:border-[var(--brand-primary)] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPin((v) => !v)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                          aria-label={showConfirmPin ? "Sembunyikan PIN" : "Lihat PIN"}
                        >
                          <i className={`fi ${showConfirmPin ? "fi-rr-eye-crossed" : "fi-rr-eye"} text-sm leading-none`} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {pinError && <p className="text-xs font-semibold text-red-600">{pinError}</p>}
                  {pinSuccess && <p className="text-xs font-semibold text-[var(--brand-primary)]">{pinSuccess}</p>}

                  <button
                    type="button"
                    disabled={pinSaving || newPin.length !== 6 || confirmPin.length !== 6}
                    onClick={async () => {
                      if (newPin !== confirmPin) {
                        setPinError(lang === "id" ? "Konfirmasi PIN tidak cocok." : "PIN confirmation does not match.");
                        return;
                      }
                      setPinSaving(true);
                      setPinError("");
                      setPinSuccess("");
                      try {
                        const res = await fetch("/api/auth/pin", {
                          method: "PUT",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ userId, email, newPin }),
                        });
                        const data = await res.json();
                        if (!data.success) {
                          setPinError(data.error || "Gagal menyimpan PIN baru.");
                        } else {
                          setPinSuccess(lang === "id" ? "PIN berhasil diperbarui!" : "PIN updated successfully!");
                          setTimeout(() => setViewMode("hub"), 1200);
                        }
                      } catch {
                        setPinError("Terjadi kesalahan jaringan.");
                      } finally {
                        setPinSaving(false);
                      }
                    }}
                    className="w-full rounded-full bg-slate-900 text-white py-2.5 text-xs font-bold hover:bg-slate-800 disabled:opacity-50 transition"
                  >
                    {pinSaving
                      ? lang === "id" ? "Menyimpan..." : "Saving..."
                      : lang === "id" ? "Simpan PIN Baru" : "Save New PIN"}
                  </button>
                </>
              )}
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setViewMode("hub")}
                className="w-8 h-8 rounded-full hover:bg-slate-200/60 flex items-center justify-center text-slate-700"
                aria-label="Kembali"
              >
                ←
              </button>
              <h1 className="text-xl font-bold text-slate-900">{t.editProfile}</h1>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
              <div className="rounded-xl bg-white border border-slate-200/90 px-4 py-2.5">
                <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                  Nama panjang
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full text-sm font-medium text-slate-900 focus:outline-none"
                  required
                />
              </div>

              <div className="rounded-xl bg-slate-200/75 border border-slate-200 px-4 py-2.5">
                <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                  Nomor telepon
                </label>
                <input
                  type="text"
                  value={phoneNumber}
                  disabled
                  className="w-full bg-transparent text-sm font-medium text-slate-600 focus:outline-none"
                />
              </div>

              <div className="rounded-xl bg-white border border-slate-200/90 px-4 py-2.5 flex items-center justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Email</label>
                  <input
                    type="email"
                    value={email}
                    disabled={!editingEmail}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-transparent text-sm font-medium text-slate-900 focus:outline-none disabled:text-slate-700"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setEditingEmail((v) => !v)}
                  className="rounded-full border border-slate-900 px-3.5 py-1 text-[11px] font-bold text-slate-900 hover:bg-slate-50 shrink-0"
                >
                  {editingEmail ? "Selesai" : "Ubah"}
                </button>
              </div>

              <div className="rounded-xl bg-white border border-slate-200/90 px-4 py-3">
                <span className="block text-[10px] font-semibold text-slate-500 mb-2">Jenis kelamin</span>
                <div className="flex items-center gap-6">
                  {["Pria", "Wanita"].map((g) => (
                    <label key={g} className="inline-flex items-center gap-2 cursor-pointer text-xs font-medium text-slate-800">
                      <input
                        type="radio"
                        name="gender"
                        value={g}
                        checked={gender === g}
                        onChange={(e) => setGender(e.target.value)}
                        className="accent-[var(--brand-primary)]"
                      />
                      <span>{g}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="rounded-xl bg-white border border-slate-200/90 px-4 py-2.5 space-y-1.5">
                <label className="block text-[10px] font-semibold text-slate-500">
                  Tanggal lahir
                </label>
                {(() => {
                  const [bYear = "", bMonth = "", bDay = ""] = (birthDate || "").split("-");
                  const updateBirthPart = (part, val) => {
                    const y = part === "y" ? val : bYear || "2000";
                    const m = part === "m" ? val : bMonth || "01";
                    const d = part === "d" ? val : bDay || "01";
                    if (!val && part === "y" && !bMonth && !bDay) {
                      setBirthDate("");
                      return;
                    }
                    setBirthDate(`${y}-${m}-${d}`);
                  };
                  const months = [
                    { v: "01", l: "Januari" },
                    { v: "02", l: "Februari" },
                    { v: "03", l: "Maret" },
                    { v: "04", l: "April" },
                    { v: "05", l: "Mei" },
                    { v: "06", l: "Juni" },
                    { v: "07", l: "Juli" },
                    { v: "08", l: "Agustus" },
                    { v: "09", l: "September" },
                    { v: "10", l: "Oktober" },
                    { v: "11", l: "November" },
                    { v: "12", l: "Desember" },
                  ];
                  return (
                    <div className="grid grid-cols-3 gap-2">
                      <select
                        aria-label="Tanggal lahir"
                        value={bDay}
                        onChange={(e) => updateBirthPart("d", e.target.value)}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-900 focus:border-[var(--brand-primary)] focus:outline-none"
                      >
                        <option value="">Tgl</option>
                        {Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, "0")).map((d) => (
                          <option key={d} value={d}>
                            {Number(d)}
                          </option>
                        ))}
                      </select>
                      <select
                        aria-label="Bulan lahir"
                        value={bMonth}
                        onChange={(e) => updateBirthPart("m", e.target.value)}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-900 focus:border-[var(--brand-primary)] focus:outline-none"
                      >
                        <option value="">Bulan</option>
                        {months.map((m) => (
                          <option key={m.v} value={m.v}>
                            {m.l}
                          </option>
                        ))}
                      </select>
                      <select
                        aria-label="Tahun lahir"
                        value={bYear}
                        onChange={(e) => updateBirthPart("y", e.target.value)}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-900 focus:border-[var(--brand-primary)] focus:outline-none"
                      >
                        <option value="">Tahun</option>
                        {Array.from({ length: 90 }, (_, i) => String(2026 - i)).map((y) => (
                          <option key={y} value={y}>
                            {y}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                })()}
              </div>

              <div className="rounded-xl bg-white border border-slate-200/90 px-4 py-2.5">
                <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Alamat</label>
                <input
                  type="text"
                  placeholder="Contoh: Jl. Sudirman No. 10"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full text-sm font-medium text-slate-900 focus:outline-none"
                />
              </div>

              {/* Custom Searchable Provinsi Dropdown */}
              <SearchableDropdown
                label="Provinsi"
                value={province}
                options={wilayahData}
                placeholder="Cari provinsi..."
                onChange={(nextProv) => {
                  setProvince(nextProv);
                  const provObj = wilayahData.find((p) => p.name === nextProv);
                  if (provObj?.cities?.length > 0) {
                    setCity(provObj.cities[0].name);
                  }
                }}
              />

              {/* Custom Searchable Kota Dropdown */}
              <SearchableDropdown
                label="Kota / Kabupaten"
                value={city}
                options={availableCitiesForProvince}
                placeholder="Cari kota atau kabupaten..."
                onChange={(nextCity) => setCity(nextCity)}
              />

              {profileError && (
                <p className="text-xs font-semibold text-red-600">{profileError}</p>
              )}
              {savedNotice && (
                <p className="text-xs font-semibold text-emerald-700 text-center">{savedNotice}</p>
              )}

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="w-full rounded-full bg-[#18181B] hover:bg-[#27272A] py-3 text-xs font-bold text-white transition disabled:opacity-50"
                >
                  {saving ? t.saving : t.save}
                </button>
              </div>
            </form>
          </>
        )}
      </main>

      {/* Language Picker Modal */}
      {langModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-xs rounded-2xl bg-white border border-slate-200 p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">{t.language}</h3>
              <button
                type="button"
                onClick={() => setLangModalOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                ✕
              </button>
            </div>
            <div className="space-y-2 text-xs">
              {[
                { id: "id", label: "Bahasa Indonesia (Default)" },
                { id: "en", label: "English" },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setLang(opt.id);
                    setLangModalOpen(false);
                  }}
                  className={`w-full rounded-xl px-4 py-3 text-left font-semibold border flex items-center justify-between transition cursor-pointer ${
                    lang === opt.id
                      ? "border-[#D94E32] bg-[#D94E32]/10 text-[#D94E32]"
                      : "border-stone-200 bg-white text-stone-700 hover:bg-stone-50"
                  }`}
                >
                  <span>{opt.label}</span>
                  {lang === opt.id && <span>✓</span>}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
