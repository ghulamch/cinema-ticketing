"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { useLang } from "@/lib/i18n";
import { BRAND, AMBIENT_BG } from "@/lib/brand";

export default function BioskopListPage() {
  const { lang, localePath } = useLang();
  const isId = lang === "id";

  const [selectedCity, setSelectedCity] = useState("JAKARTA");
  const [cinemas, setCinemas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("cinepolos_city") || localStorage.getItem("mtixx_city");
      if (saved) setSelectedCity(saved);
    }

    fetch("/api/cinemas")
      .then((r) => r.json())
      .then((d) => {
        if (d.success) setCinemas(d.cinemas || []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const cityList = useMemo(() => {
    const unique = Array.from(new Set(cinemas.map((c) => (c.city || "").toUpperCase()).filter(Boolean)));
    return unique.length > 0 ? unique : ["JAKARTA", "SURABAYA", "SIDOARJO", "BANDUNG"];
  }, [cinemas]);

  const filteredCinemas = useMemo(() => {
    const cityTarget = selectedCity.trim().toUpperCase();
    const q = search.trim().toLowerCase();
    return cinemas.filter((c) => {
      const cityMatch = !cityTarget || (c.city || "").toUpperCase() === cityTarget;
      const searchMatch = !q || (c.name || "").toLowerCase().includes(q) || (c.address || "").toLowerCase().includes(q);
      return cityMatch && searchMatch;
    });
  }, [cinemas, selectedCity, search]);

  return (
    <div style={AMBIENT_BG} className="min-h-screen text-slate-900">
      <SiteHeader
        selectedCity={selectedCity}
        cities={cityList}
        onCityChange={(c) => setSelectedCity(c)}
      />

      <main className="mx-auto max-w-2xl px-4 sm:px-6 pt-8 pb-24 space-y-5">
        {/* Breadcrumb */}
        <div className="text-xs text-slate-500">
          <Link href={localePath("/")} className="hover:underline">
            {isId ? "Beranda" : "Home"}
          </Link>{" "}
          / <strong className="text-slate-800">{isId ? "Bioskop" : "Cinemas"}</strong>
        </div>

        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
          {isId ? "Bioskop" : "Cinemas"}
        </h1>

        {/* Search Input */}
        <div className="relative">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              isId ? `Cari bioskop di ${selectedCity}` : `Search cinemas in ${selectedCity}`
            }
            className="w-full rounded-full border border-slate-200 bg-white px-4 py-2.5 pl-10 text-xs sm:text-[13px] text-slate-800 shadow-2xs placeholder-slate-400 focus:border-slate-400 focus:outline-none"
          />
          <svg
            className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth="2"
          >
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
        </div>

        {/* Cinema Cards */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-20 rounded-2xl bg-white/80 border border-slate-200 animate-pulse" />
            ))}
          </div>
        ) : filteredCinemas.length === 0 ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center space-y-1.5">
            <p className="text-sm font-bold text-slate-800">
              {isId ? `Belum ada bioskop di ${selectedCity}` : `No cinemas in ${selectedCity}`}
            </p>
            <p className="text-xs text-slate-500">
              {isId ? "Coba pilih kota lain di header." : "Try selecting another city in the header."}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredCinemas.map((cinema) => (
              <Link
                key={cinema.id}
                href={localePath("/film")}
                className="flex items-center justify-between gap-4 rounded-2xl bg-white border border-slate-200/80 px-5 py-4 shadow-2xs hover:shadow-md hover:border-slate-300 transition"
              >
                <div className="space-y-1.5 min-w-0">
                  <h2 className="text-sm font-extrabold text-slate-900 uppercase tracking-tight truncate">
                    {cinema.name}
                  </h2>
                  {cinema.address && (
                    <p className="text-[11px] text-slate-500 truncate">{cinema.address}</p>
                  )}
                  <span className="inline-block rounded-full border border-slate-300 bg-slate-50 px-2.5 py-0.5 text-[10px] font-bold">
                    <span style={{ color: "var(--brand-primary)" }}>{BRAND.brandPrefix}</span>
                    <span style={{ color: "var(--brand-accent)" }}>{BRAND.brandAccent}</span>
                  </span>
                </div>
                <span className="text-slate-400 text-sm shrink-0">›</span>
              </Link>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
