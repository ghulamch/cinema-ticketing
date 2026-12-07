"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useLang } from "@/lib/i18n";
import { BRAND } from "@/lib/brand";
import { useLiveBrand } from "@/lib/useLiveBrand";

function formatRupiah(num) {
  return "Rp" + Number(num || 0).toLocaleString("id-ID");
}

export default function LokasiPage() {
  const { lang, localePath } = useLang();
  const isId = lang === "id";
  const liveBrand = useLiveBrand();
  const brandDisplay = String(liveBrand.brandName || BRAND.brandName || "Studyholic").replace(
    /cin[eé]mora|workmora/gi,
    "Studyholic"
  );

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

  const venueTitle = String(venue?.name || `${brandDisplay} Hub SCBD`).replace(
    /cin[eé]mora|workmora/gi,
    "Studyholic"
  );

  return (
    <div className="min-h-screen bg-[#FDF8F3] text-[#141414] selection:bg-[#D94E32]/15 selection:text-[#141414]">
      <header className="sticky top-0 z-40 bg-[#FDF8F3] border-b border-stone-200/80">
        <div className="w-full flex items-center justify-between px-4 sm:px-8 lg:px-12 xl:px-16 py-3.5">
          <Link href={localePath("/")} className="flex items-center">
            <img src="/logo_studyholic.svg" alt={brandDisplay} className="h-8 sm:h-9 w-auto" />
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-stone-600">
            <Link href={localePath("/ruang")} className="hover:text-[#141414]">
              Booking Meja
            </Link>
            <Link href={localePath("/pesanan")} className="hover:text-[#141414]">
              Pesanan Saya
            </Link>
          </nav>

          <Link
            href={localePath("/ruang")}
            className="rounded-full bg-[#D94E32] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#c44228] transition"
          >
            Booking Meja
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 sm:px-6 pt-8 pb-24 space-y-6">
        {loading ? (
          <div className="space-y-4">
            <div className="h-44 rounded-3xl bg-white border border-stone-200 animate-pulse" />
            <div className="h-28 rounded-2xl bg-white border border-stone-200 animate-pulse" />
          </div>
        ) : !venue ? (
          <div className="rounded-3xl bg-white p-8 text-center text-sm text-stone-500 border border-stone-200">
            {isId ? "Profil lokasi belum tersedia." : "Location profile not available yet."}
          </div>
        ) : (
          <>
            <section className="rounded-3xl bg-white border border-stone-200 p-6 sm:p-8 shadow-2xs space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#D94E32]/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#D94E32]">
                    {venue.city}
                  </span>
                  <h1 className="font-['Playfair_Display',Georgia,serif] text-3xl sm:text-4xl font-bold tracking-[-0.02em] text-[#141414]">
                    {venueTitle}
                  </h1>
                  <p className="text-sm text-stone-600 max-w-xl">{venue.address}</p>
                </div>

                <Link
                  href={localePath("/ruang")}
                  className="inline-flex items-center gap-2 rounded-full bg-[#D94E32] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#c44228] transition"
                >
                  <span>{isId ? "Booking Meja Sekarang" : "Book a Desk Now"}</span>
                  <span aria-hidden="true">→</span>
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-stone-100">
                <div className="rounded-2xl bg-[#FDF8F3] border border-stone-200/70 p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
                    {isId ? "Jam Operasional" : "Opening Hours"}
                  </p>
                  <p className="mt-1 text-sm font-extrabold text-[#141414]">
                    {venue.open_hours || "08:00 - 22:00 WIB"}
                  </p>
                </div>
                <div className="rounded-2xl bg-[#FDF8F3] border border-stone-200/70 p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
                    {isId ? "Total Lantai" : "Total Floors"}
                  </p>
                  <p className="mt-1 text-sm font-extrabold text-[#141414]">
                    {rooms.length} {isId ? "Lantai Aktif" : "Active Floors"}
                  </p>
                </div>
                <div className="rounded-2xl bg-[#FDF8F3] border border-stone-200/70 p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
                    {isId ? "Total Unit Meja & Ruang" : "Total Units"}
                  </p>
                  <p className="mt-1 text-sm font-extrabold text-[#141414]">
                    {rooms.reduce((s, r) => s + Number(r.total_capacity || 0), 0)} Unit
                  </p>
                </div>
              </div>

              {facilityList.length > 0 && (
                <div className="space-y-2 pt-1">
                  <p className="text-xs font-bold text-stone-700">
                    {isId ? "Fasilitas Termasuk" : "Included Amenities"}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {facilityList.map((fac) => (
                      <span
                        key={fac}
                        className="rounded-full border border-stone-200 bg-[#FDF8F3] px-3 py-1 text-[11px] font-semibold text-stone-700"
                      >
                        {fac}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </section>

            <section className="space-y-3">
              <h2 className="font-['Playfair_Display',Georgia,serif] text-2xl font-bold text-[#141414]">
                {isId ? "Daftar Lantai di Lokasi Ini" : "Floors at This Location"}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {rooms.map((rm) => (
                  <Link
                    key={rm.id}
                    href={localePath("/ruang")}
                    className="rounded-2xl bg-white border border-stone-200 p-4 shadow-2xs hover:border-[#D94E32]/50 transition space-y-2 block"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-extrabold text-[#141414]">{rm.name}</p>
                        <p className="text-[11px] font-semibold text-stone-500">
                          {isId ? "Sewa per jam" : "Hourly booking"}
                        </p>
                      </div>
                      <span className="rounded-full bg-[#FDF8F3] border border-stone-200 px-2.5 py-1 text-[11px] font-bold text-stone-700">
                        {rm.total_capacity} Unit
                      </span>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-stone-100 text-xs text-stone-600">
                      <span>{isId ? "Mulai dari" : "Starting from"}</span>
                      <span className="font-bold text-[#D94E32]">
                        {formatRupiah(rm.weekday_price || 25000)}/jam
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
