"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { MobileBottomNav } from "@/components/MobileBottomNav";
import { useLang } from "@/lib/i18n";
import { AMBIENT_BG } from "@/lib/brand";
import { slugifyTitle } from "@/lib/slug";

function formatRupiah(num) {
  return "Rp" + Number(num || 0).toLocaleString("id-ID");
}

const MODE_LABELS = {
  PER_DESK: "Per Meja",
  WHOLE_ROOM: "Seluruh Ruangan",
  HYBRID: "Per Meja / Seluruh Ruang",
};

export default function RuangListPage() {
  const { lang, localePath } = useLang();
  const isId = lang === "id";

  const [venue, setVenue] = useState(null);
  const [availableSpaces, setAvailableSpaces] = useState([]);
  const [comingSoonSpaces, setComingSoonSpaces] = useState([]);
  const [loading, setLoading] = useState(true);

  const [activeTab, setActiveTab] = useState("AVAILABLE");
  const [search, setSearch] = useState("");
  const [viewType, setViewType] = useState("grid");

  useEffect(() => {
    if (typeof window !== "undefined") {
      const tabParam = new URLSearchParams(window.location.search).get("tab")?.toUpperCase();
      if (tabParam === "COMING_SOON" || tabParam === "SOON" || tabParam === "ADVANCE") {
        setActiveTab("COMING_SOON");
      }
    }
    fetch("/api/spaces?limit=50", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d.success && d.data) {
          setVenue(d.data.venue || null);
          setAvailableSpaces(d.data.availableSpaces || []);
          setComingSoonSpaces(d.data.comingSoonSpaces || []);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const displayedSpaces = useMemo(() => {
    const source = activeTab === "AVAILABLE" ? availableSpaces : comingSoonSpaces;
    const q = search.trim().toLowerCase();
    return source.filter(
      (s) =>
        !q ||
        (s.title || "").toLowerCase().includes(q) ||
        (s.category || "").toLowerCase().includes(q) ||
        (s.amenities || "").toLowerCase().includes(q)
    );
  }, [activeTab, availableSpaces, comingSoonSpaces, search]);

  return (
    <div style={AMBIENT_BG} className="min-h-screen text-slate-900">
      <SiteHeader selectedCity={venue?.name || "Workmora Hub SCBD"} />

      <main className="mx-auto max-w-4xl px-4 sm:px-6 pt-8 pb-28 space-y-5">
        <div className="text-xs text-slate-500">
          <Link href={localePath("/")} className="hover:underline">
            {isId ? "Beranda" : "Home"}
          </Link>{" "}
          / <strong className="text-slate-800">{isId ? "Ruang Kerja" : "Workspaces"}</strong>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
              {isId ? "Katalog Ruang Kerja" : "Workspace Catalog"}
            </h1>
            {venue && (
              <p className="text-xs text-slate-500 mt-1">
                {venue.name} • {venue.address}
              </p>
            )}
          </div>

          <div className="inline-flex rounded-full bg-slate-100 p-1 self-start">
            <button
              type="button"
              onClick={() => setActiveTab("AVAILABLE")}
              className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
                activeTab === "AVAILABLE"
                  ? "bg-[var(--brand-primary)] text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {isId ? "Tersedia" : "Available"} ({availableSpaces.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("COMING_SOON")}
              className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
                activeTab === "COMING_SOON"
                  ? "bg-[var(--brand-primary)] text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {isId ? "Segera Hadir" : "Coming Soon"} ({comingSoonSpaces.length})
            </button>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative flex-1">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isId ? "Cari ruang, kategori, atau fasilitas..." : "Search spaces, categories, or amenities..."}
              className="w-full rounded-full border border-slate-200 bg-white px-4 py-2.5 pl-10 text-xs sm:text-[13px] text-slate-800 shadow-2xs placeholder-slate-400 focus:border-slate-400 focus:outline-none"
            />
            <i className="fi fi-rr-search absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-sm" aria-hidden="true" />
          </div>

          <div className="inline-flex rounded-full border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setViewType("grid")}
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                viewType === "grid" ? "bg-slate-900 text-white" : "text-slate-600"
              }`}
            >
              Grid
            </button>
            <button
              type="button"
              onClick={() => setViewType("list")}
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                viewType === "list" ? "bg-slate-900 text-white" : "text-slate-600"
              }`}
            >
              List
            </button>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="h-64 rounded-2xl bg-slate-200 animate-pulse" />
            ))}
          </div>
        ) : displayedSpaces.length === 0 ? (
          <div className="rounded-3xl bg-white p-8 text-center text-sm text-slate-500 border border-slate-200">
            {isId ? "Tidak ada ruang kerja yang cocok dengan pencarian Anda." : "No matching workspaces found."}
          </div>
        ) : viewType === "grid" ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {displayedSpaces.map((sp) => (
              <Link
                key={sp.id}
                href={localePath(`/ruang/${slugifyTitle(sp.title)}`)}
                className="group rounded-2xl bg-white border border-slate-200/80 overflow-hidden shadow-2xs hover:shadow-md transition flex flex-col"
              >
                <div className="relative h-44 bg-slate-100 overflow-hidden">
                  <img
                    src={sp.posterSrc && !sp.posterSrc.includes("poster-hotdesk") ? sp.posterSrc : "/spaces/hot-desk.jpg"}
                    alt={sp.title}
                    className="h-full w-full object-cover group-hover:scale-105 transition duration-300"
                  />
                  <span className="absolute top-2.5 left-2.5 rounded-full bg-slate-900/85 px-2.5 py-1 text-[10px] font-bold text-white">
                    {sp.category}
                  </span>
                  <span className="absolute bottom-2.5 right-2.5 rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-bold text-slate-900">
                    {MODE_LABELS[sp.bookingMode] || "Per Meja"}
                  </span>
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between space-y-2">
                  <div>
                    <h2 className="text-sm font-extrabold text-slate-900 line-clamp-1">{sp.title}</h2>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {sp.capacityLabel} • {sp.durationFormatted}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">{sp.amenities}</p>
                  </div>
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-xs font-extrabold text-[var(--brand-primary)]">
                      {formatRupiah(sp.basePrice)}
                    </span>
                    <span className="text-[11px] font-bold text-[var(--brand-accent)]">
                      {isId ? "Booking →" : "Book →"}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="space-y-3">
            {displayedSpaces.map((sp) => (
              <Link
                key={sp.id}
                href={localePath(`/ruang/${slugifyTitle(sp.title)}`)}
                className="flex items-center gap-4 rounded-2xl bg-white border border-slate-200/80 p-3.5 shadow-2xs hover:shadow-md transition"
              >
                <img
                  src={sp.posterSrc && !sp.posterSrc.includes("poster-hotdesk") ? sp.posterSrc : "/spaces/hot-desk.jpg"}
                  alt={sp.title}
                  className="h-20 w-24 rounded-xl object-cover shrink-0 bg-slate-100"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                      {sp.category}
                    </span>
                    <span className="text-[10px] font-semibold text-slate-500">
                      {MODE_LABELS[sp.bookingMode] || "Per Meja"}
                    </span>
                  </div>
                  <h2 className="text-sm font-extrabold text-slate-900 mt-1 truncate">{sp.title}</h2>
                  <p className="text-[11px] text-slate-500 truncate">{sp.amenities}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-xs font-extrabold text-[var(--brand-primary)]">
                    {formatRupiah(sp.basePrice)}
                  </p>
                  <p className="text-[10px] text-slate-500">{sp.durationFormatted}</p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>

      <MobileBottomNav active="home" />
    </div>
  );
}
