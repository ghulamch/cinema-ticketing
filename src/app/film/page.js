"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { useLang } from "@/lib/i18n";
import BRAND from "@/config/brand.json";

const ACCENT = BRAND.accentColor || "#D97706";
const AMBIENT_BG = {
  background: `linear-gradient(135deg, #FFFFFF 0%, ${ACCENT}0A 55%, ${ACCENT}22 100%)`,
};

export default function FilmListPage() {
  const { lang, localePath } = useLang();
  const isId = lang === "id";

  const [selectedCity, setSelectedCity] = useState("JABODETABEK");
  const [cityHydrated, setCityHydrated] = useState(false);
  const [cityList, setCityList] = useState(["JAKARTA", "SURABAYA", "SIDOARJO", "BANDUNG"]);
  const [nowPlaying, setNowPlaying] = useState([]);
  const [advanceSales, setAdvanceSales] = useState([]);
  const [loading, setLoading] = useState(true);

  const [activeTab, setActiveTab] = useState("NOW"); // "NOW" | "ADVANCE" | "SOON"
  const [search, setSearch] = useState("");
  const [viewType, setViewType] = useState("grid"); // "grid" | "list"

  useEffect(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("cinepolos_city") || localStorage.getItem("mtixx_city");
      if (saved) setSelectedCity(saved);
      const tabParam = new URLSearchParams(window.location.search).get("tab")?.toUpperCase();
      if (tabParam === "ADVANCE" || tabParam === "SOON" || tabParam === "NOW") {
        setActiveTab(tabParam);
      }
    }
    setCityHydrated(true);
  }, []);

  useEffect(() => {
    if (!cityHydrated) return;
    setLoading(true);
    const cityParam = selectedCity ? `?city=${encodeURIComponent(selectedCity)}` : "";
    fetch(`/api/movies${cityParam}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d.success && d.data) {
          setNowPlaying(d.data.nowPlaying || []);
          setAdvanceSales(d.data.advanceSales || []);
          if (d.data.cities?.length > 0) {
            setCityList(d.data.cities);
            if (!d.data.cities.includes(selectedCity)) {
              const matched = d.data.cities.find((c) =>
                selectedCity.toUpperCase().includes(c.toUpperCase())
              );
              const fallback = matched || d.data.cities[0];
              setSelectedCity(fallback);
              if (typeof window !== "undefined") {
                localStorage.setItem("cinepolos_city", fallback);
              }
            }
          }
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [selectedCity, cityHydrated]);

  const displayedMovies = useMemo(() => {
    const source = activeTab === "NOW" ? nowPlaying : advanceSales;
    const q = search.trim().toLowerCase();
    return source.filter((m) => !q || (m.title || "").toLowerCase().includes(q));
  }, [activeTab, nowPlaying, advanceSales, search]);

  return (
    <div style={AMBIENT_BG} className="min-h-screen text-slate-900">
      <SiteHeader
        selectedCity={selectedCity}
        cities={cityList}
        onCityChange={(c) => setSelectedCity(c)}
      />

      <main className="mx-auto max-w-5xl px-4 sm:px-6 pt-8 pb-24 space-y-6">
        {/* Breadcrumb */}
        <div className="text-xs text-slate-500">
          <Link href={localePath("/")} className="hover:underline">
            {isId ? "Beranda" : "Home"}
          </Link>{" "}
          / <strong className="text-slate-800">{isId ? "Film" : "Movies"}</strong>
        </div>

        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
          {isId ? "Film" : "Movies"}
        </h1>

        {/* Tabs + Search + View Toggle */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {[
              { id: "NOW", label: isId ? "Lagi tayang" : "Now playing" },
              { id: "ADVANCE", label: "Advance ticket sales" },
              { id: "SOON", label: isId ? "Akan tayang" : "Coming soon" },
            ].map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-bold transition ${
                    active
                      ? "bg-slate-900 text-white shadow-xs"
                      : "bg-white text-slate-700 border border-slate-300/80 hover:border-slate-400"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-52">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={isId ? "Cari film" : "Search movies"}
                className="w-full rounded-full border border-slate-200 bg-white px-3.5 py-1.5 pl-8 text-xs text-slate-800 focus:border-slate-400 focus:outline-none"
              />
              <svg
                className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth="2"
              >
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
            </div>

            <div className="flex items-center rounded-lg border border-slate-200 bg-white p-0.5">
              <button
                type="button"
                onClick={() => setViewType("grid")}
                className={`px-2 py-1 rounded text-xs font-bold ${
                  viewType === "grid" ? "bg-slate-900 text-white" : "text-slate-500"
                }`}
                title="Grid"
              >
                ⊞
              </button>
              <button
                type="button"
                onClick={() => setViewType("list")}
                className={`px-2 py-1 rounded text-xs font-bold ${
                  viewType === "list" ? "bg-slate-900 text-white" : "text-slate-500"
                }`}
                title="List"
              >
                ☰
              </button>
            </div>
          </div>
        </div>

        {/* Movies Grid / List */}
        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="aspect-[2/3] rounded-2xl bg-white/80 border border-slate-200 animate-pulse" />
            ))}
          </div>
        ) : displayedMovies.length === 0 ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center text-xs text-slate-500">
            {isId ? "Tidak ada film yang ditemukan." : "No movies found."}
          </div>
        ) : viewType === "grid" ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
            {displayedMovies.map((m) => (
              <Link
                key={m.id}
                href={localePath(`/film/${m.id}`)}
                className="group space-y-2"
              >
                <div className="relative aspect-[2/3] w-full overflow-hidden rounded-2xl bg-slate-200 shadow-xs group-hover:shadow-md transition">
                  {activeTab !== "NOW" && (
                    <span className="absolute top-0 left-0 z-10 rounded-br-xl bg-[#0E8A78] px-2.5 py-1 text-[10px] font-bold text-white">
                      {activeTab === "ADVANCE" ? "Advance ticket sales" : isId ? "Akan tayang" : "Coming soon"}
                    </span>
                  )}
                  <img
                    src={m.posterSrc || "/poster-hunger-games.jpg"}
                    alt={m.title}
                    className="h-full w-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />
                </div>
                <div>
                  <h2 className="text-xs sm:text-[13px] font-extrabold text-slate-900 uppercase truncate">
                    {m.title}
                  </h2>
                  <div className="mt-1 flex items-center gap-1.5 text-[10px] text-slate-600">
                    <span className="rounded bg-slate-200/80 px-1.5 py-0.5 font-bold">
                      {m.badgeFormat || "2D"}
                    </span>
                    <span className="rounded bg-amber-100 px-1.5 py-0.5 font-bold text-amber-900">
                      {m.rating || "13+"}
                    </span>
                    <span>{m.durationFormatted || "2h 0m"}</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="space-y-3">
            {displayedMovies.map((m) => (
              <Link
                key={m.id}
                href={localePath(`/film/${m.id}`)}
                className="flex items-center gap-4 rounded-2xl bg-white border border-slate-200/80 p-3 shadow-2xs hover:shadow-md transition"
              >
                <img
                  src={m.posterSrc || "/poster-hunger-games.jpg"}
                  alt={m.title}
                  className="h-24 w-16 rounded-xl object-cover shrink-0"
                />
                <div className="min-w-0 space-y-1">
                  <h2 className="text-sm font-extrabold text-slate-900 uppercase truncate">{m.title}</h2>
                  <p className="text-xs text-slate-500 truncate">{m.genre || "Drama"}</p>
                  <div className="flex items-center gap-1.5 text-[10px] text-slate-600">
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 font-bold">{m.badgeFormat || "2D"}</span>
                    <span className="rounded bg-amber-100 px-1.5 py-0.5 font-bold text-amber-900">{m.rating || "13+"}</span>
                    <span>{m.durationFormatted || "2h 0m"}</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
