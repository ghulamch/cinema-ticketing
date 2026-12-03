"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SiteHeader } from "@/components/SiteHeader";
import wilayahData from "@/data/wilayah.json";

export default function EditProfilePage() {
  const router = useRouter();
  const [userId, setUserId] = useState(null);
  const [fullName, setFullName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [email, setEmail] = useState("");
  const [editingEmail, setEditingEmail] = useState(false);
  const [gender, setGender] = useState("Pria");
  const [birthDate, setBirthDate] = useState("");
  const [editingBirthDate, setEditingBirthDate] = useState(false);
  const [address, setAddress] = useState("");
  const [province, setProvince] = useState(wilayahData[0]?.name || "JAWA TIMUR");
  const [city, setCity] = useState(wilayahData[0]?.cities?.[0]?.name || "KABUPATEN SIDOARJO");
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState("");

  const availableCitiesForProvince = useMemo(() => {
    const found = wilayahData.find((p) => p.name === province);
    return found ? found.cities : [];
  }, [province]);

  useEffect(() => {
    if (typeof window === "undefined") return;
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
      setEmail(parsed.email || "");
      if (parsed.city) setCity(parsed.city);
      else {
        const savedCity = localStorage.getItem("cinepolos_city");
        if (savedCity) setCity(savedCity);
      }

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
              if (p.birth_date) setBirthDate(p.birth_date);
              if (p.address) setAddress(p.address);
              if (p.province) setProvince(p.province);
              if (p.city) setCity(p.city);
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
    try {
      const res = await fetch("/api/auth/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId,
          fullName,
          email,
          gender,
          birthDate,
          address,
          province,
          city,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success && typeof window !== "undefined") {
        localStorage.setItem("cinepolos_user", JSON.stringify(data.user));
        localStorage.setItem("mtixx_user", JSON.stringify(data.user));
        if (data.user.city) {
          localStorage.setItem("cinepolos_city", data.user.city.toUpperCase());
        }
        setSavedNotice("Profil berhasil diperbarui.");
        setEditingEmail(false);
        setEditingBirthDate(false);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-white via-[#F5FCFB] to-[#DCF3F5] text-slate-800 flex flex-col pb-16">
      <SiteHeader selectedCity={city} onCityChange={setCity} />

      <main className="flex-1 mx-auto w-full max-w-2xl px-4 py-7 space-y-5">
        <div className="text-[11px] text-slate-500">
          <Link href="/" className="hover:underline">
            Beranda
          </Link>{" "}
          / c.polos / <strong className="text-slate-800">Edit profil</strong>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            href="/"
            className="w-8 h-8 rounded-full hover:bg-slate-200/60 flex items-center justify-center text-slate-700"
            aria-label="Kembali"
          >
            ←
          </Link>
          <h1 className="text-xl font-bold text-slate-900">Edit profil</h1>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          {/* Nama panjang */}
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

          {/* Nomor telepon (readonly) */}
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

          {/* Email */}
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

          {/* Jenis kelamin */}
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
                    className="accent-[#0E8A78]"
                  />
                  <span>{g}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Tanggal lahir */}
          <div className="rounded-xl bg-white border border-slate-200/90 px-4 py-2.5 flex items-center justify-between gap-3">
            <div className="flex-1 min-w-0">
              <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                Tanggal lahir
              </label>
              <input
                type="date"
                value={birthDate}
                disabled={!editingBirthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                className="w-full bg-transparent text-sm font-medium text-slate-900 focus:outline-none disabled:text-slate-700"
              />
            </div>
            <button
              type="button"
              onClick={() => setEditingBirthDate((v) => !v)}
              className="rounded-full border border-slate-900 px-3.5 py-1 text-[11px] font-bold text-slate-900 hover:bg-slate-50 shrink-0"
            >
              {editingBirthDate ? "Selesai" : "Ubah"}
            </button>
          </div>

          {/* Alamat */}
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

          {/* Provinsi */}
          <div className="rounded-xl bg-white border border-slate-200/90 px-4 py-2.5">
            <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Provinsi</label>
            <select
              value={province}
              onChange={(e) => {
                const nextProv = e.target.value;
                setProvince(nextProv);
                const provObj = wilayahData.find((p) => p.name === nextProv);
                if (provObj?.cities?.length > 0) {
                  setCity(provObj.cities[0].name);
                }
              }}
              className="w-full bg-transparent text-sm font-medium text-slate-900 focus:outline-none cursor-pointer"
            >
              {wilayahData.map((p) => (
                <option key={p.code} value={p.name}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          {/* Kota */}
          <div className="rounded-xl bg-white border border-slate-200/90 px-4 py-2.5">
            <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Kota / Kabupaten</label>
            <select
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full bg-transparent text-sm font-medium text-slate-900 focus:outline-none cursor-pointer"
            >
              {availableCitiesForProvince.map((c) => (
                <option key={c.code} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {savedNotice && (
            <p className="text-xs font-semibold text-emerald-700 text-center">{savedNotice}</p>
          )}

          <div className="pt-2">
            <button
              type="submit"
              disabled={saving}
              className="w-full rounded-full bg-[#18181B] hover:bg-[#27272A] py-3 text-xs font-bold text-white transition disabled:opacity-50"
            >
              {saving ? "Menyimpan..." : "Simpan"}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
