"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { MobileBottomNav } from "@/components/MobileBottomNav";
import { useLang } from "@/lib/i18n";
import { AMBIENT_BG } from "@/lib/brand";

function formatRupiah(num) {
  return "Rp" + Number(num || 0).toLocaleString("id-ID");
}

export default function LokasiPage() {
  const { lang, localePath } = useLang();
  const isId = lang === "id";
  const [venue, setVenue] = useState(null);
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/venue", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d.success) {
          setVenue(d.venue || null);
          setRooms(d.rooms || []);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const facilityList = String(venue?.facilities || "")
    .split(",")
    .map((f) => f.trim())
    .filter(Boolean);

  return (
    <div style={AMBIENT_BG} className="min-h-screen text-slate-900">
      <SiteHeader selectedCity={venue?.name || "Studyholic Hub SCBD"} />

      <main className="mx-auto max-w-3xl px-4 sm:px-6 pt-8 pb-28 space-y-6">
        <div className="text-xs text-slate-500">
          <Link href={localePath("/")} className="hover:underline">
            {isId ? "Beranda" : "Home"}
          </Link>{" "}
          / <strong className="text-slate-800">{isId ? "Lokasi Kami" : "Our Location"}</strong>
        </div>

        {loading ? (
          <div className="space-y-4">
            <div className="h-44 rounded-3xl bg-slate-200 animate-pulse" />
            <div className="h-28 rounded-2xl bg-slate-200 animate-pulse" />
          </div>
        ) : !venue ? (
          <div className="rounded-3xl bg-white p-8 text-center text-sm text-slate-500 border border-slate-200">
            {isId ? "Profil lokasi belum tersedia." : "Location profile not available yet."}
          </div>
        ) : (
          <>
            <section className="rounded-3xl bg-white border border-slate-200/80 p-6 sm:p-8 shadow-sm space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-primary)]/10 px-3 py-1 text-[11px] font-bold text-[var(--brand-primary)]">
                    <i className="fi fi-rr-marker text-xs" aria-hidden="true" />
                    {venue.city}
                  </span>
                  <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                    {venue.name}
                  </h1>
                  <p className="text-sm text-slate-600 max-w-xl">{venue.address}</p>
                </div>

                <Link
                  href={localePath("/ruang")}
                  className="inline-flex items-center gap-2 rounded-full bg-[var(--brand-primary)] px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:opacity-95 transition"
                >
                  <span>{isId ? "Pilih Ruang Kerja" : "Browse Workspaces"}</span>
                  <span aria-hidden="true">→</span>
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
                <div className="rounded-2xl bg-slate-50 p-3.5">
                  <p className="text-[11px] font-semibold text-slate-500">
                    {isId ? "Jam Operasional" : "Opening Hours"}
                  </p>
                  <p className="mt-1 text-sm font-bold text-slate-900">
                    {venue.open_hours || "08:00 - 22:00 WIB"}
                  </p>
                </div>
                <div className="rounded-2xl bg-slate-50 p-3.5">
                  <p className="text-[11px] font-semibold text-slate-500">
                    {isId ? "Total Zona / Ruangan" : "Total Zones / Rooms"}
                  </p>
                  <p className="mt-1 text-sm font-bold text-slate-900">{rooms.length} Zona Aktif</p>
                </div>
                <div className="rounded-2xl bg-slate-50 p-3.5">
                  <p className="text-[11px] font-semibold text-slate-500">
                    {isId ? "Kapasitas Meja Total" : "Total Desk Capacity"}
                  </p>
                  <p className="mt-1 text-sm font-bold text-slate-900">
                    {rooms.reduce((s, r) => s + Number(r.total_capacity || 0), 0)} Meja
                  </p>
                </div>
              </div>

              {facilityList.length > 0 && (
                <div className="space-y-2 pt-1">
                  <p className="text-xs font-bold text-slate-700">
                    {isId ? "Fasilitas Termasuk" : "Included Amenities"}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {facilityList.map((fac) => (
                      <span
                        key={fac}
                        className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-semibold text-slate-700"
                      >
                        {fac}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </section>

            <section className="space-y-3">
              <h2 className="text-lg font-extrabold text-slate-900">
                {isId ? "Zona & Ruangan di Lokasi Ini" : "Zones & Rooms Here"}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {rooms.map((rm) => (
                  <div
                    key={rm.id}
                    className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-2xs space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-slate-900">{rm.name}</p>
                        <p className="text-[11px] font-semibold text-slate-500">{rm.room_type}</p>
                      </div>
                      <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700">
                        {rm.total_capacity} Meja
                      </span>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs text-slate-600">
                      <span>{isId ? "Mulai dari" : "Starting from"}</span>
                      <span className="font-bold text-[var(--brand-primary)]">
                        {formatRupiah(rm.weekday_price || 45000)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}
      </main>

      <MobileBottomNav active="home" />
    </div>
  );
}
