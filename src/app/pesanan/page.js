"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";

function formatRupiah(num) {
  return "Rp" + Number(num || 0).toLocaleString("id-ID");
}

export default function MyOrdersPage() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [qrDataUrl, setQrDataUrl] = useState("");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const raw = localStorage.getItem("cinepolos_user") || localStorage.getItem("mtixx_user");
    if (!raw) {
      router.replace("/login");
      return;
    }
    try {
      const parsed = JSON.parse(raw);
      setCurrentUser(parsed);
      const params = new URLSearchParams();
      if (parsed.id) params.set("userId", String(parsed.id));
      if (parsed.phoneNumber) params.set("phoneNumber", String(parsed.phoneNumber));
      fetch(`/api/bookings?${params.toString()}`, { cache: "no-store" })
        .then((r) => r.json())
        .then((res) => {
          if (res.success) setBookings(res.bookings || []);
        })
        .catch(() => {})
        .finally(() => setLoading(false));
    } catch {
      router.replace("/login");
    }
  }, [router]);

  const handleOpenRedeemTicket = async (booking) => {
    setSelectedTicket(booking);
    setQrDataUrl("");
    try {
      const url = await QRCode.toDataURL(booking.booking_code, {
        width: 240,
        margin: 1,
        color: { dark: "#18181B", light: "#FFFFFF" },
      });
      setQrDataUrl(url);
    } catch {
      setQrDataUrl("");
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-800 flex flex-col pb-24 sm:pb-10">
      {/* Header */}
      <header className="w-full px-4 sm:px-6 py-3.5 bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="mx-auto max-w-4xl flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-700"
              aria-label="Kembali ke Beranda"
            >
              ←
            </Link>
            <div>
              <h1 className="text-sm sm:text-base font-bold text-slate-900">Pesanan Saya</h1>
              <p className="text-[11px] text-slate-500">
                {currentUser ? currentUser.fullName : "Daftar tiket bioskop Anda"}
              </p>
            </div>
          </div>

          <Link href="/" className="text-base font-bold tracking-tight text-slate-900">
            Ciné<span style={{ color: "#D97706" }}>polos</span>
          </Link>
        </div>
      </header>

      {/* Content */}
      <main className="flex-1 mx-auto w-full max-w-4xl px-4 py-6 space-y-3">
        {loading ? (
          <div className="py-16 text-center text-xs text-slate-400">Memuat daftar pesanan...</div>
        ) : bookings.length === 0 ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center space-y-3">
            <p className="text-sm font-semibold text-slate-800">Belum ada pesanan tiket</p>
            <p className="text-xs text-slate-500">
              Pilih film yang sedang tayang untuk memesan kursi dan mendapatkan E-Ticket.
            </p>
            <Link
              href="/"
              className="inline-block rounded-full bg-[#18181B] text-white px-5 py-2 text-xs font-bold hover:bg-[#27272A]"
            >
              Cari Film Sekarang
            </Link>
          </div>
        ) : (
          bookings.map((b) => (
            <div
              key={b.id}
              className="rounded-2xl bg-white border border-slate-200/90 p-4 sm:p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-bold text-slate-900">
                    {b.movie_title || "Tiket Cinépolos"}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold">
                    {b.status}
                  </span>
                </div>

                <div className="text-xs text-slate-600 flex flex-wrap gap-x-3 gap-y-1">
                  <span>
                    Kode: <strong className="text-slate-900">{b.booking_code}</strong>
                  </span>
                  {b.cinema_name && <span>{b.cinema_name}</span>}
                  {b.studio_name && <span>{b.studio_name}</span>}
                  {b.show_time && <span>{String(b.show_time).slice(0, 5)} WIB</span>}
                </div>

                <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-3">
                  {b.seats_list && (
                    <span>
                      Kursi: <strong className="text-amber-700">{b.seats_list}</strong>
                    </span>
                  )}
                  <span className="font-bold text-slate-900">{formatRupiah(b.total_amount)}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleOpenRedeemTicket(b)}
                className="rounded-full bg-[#165A48] hover:bg-[#11493A] text-white px-5 py-2.5 text-xs font-bold shrink-0 transition active:scale-95"
              >
                Redeem / QR Tiket
              </button>
            </div>
          ))
        )}
      </main>

      {/* Redeem E-Ticket Modal with Scannable QR Code */}
      {selectedTicket && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 bg-[#165A48] text-white flex items-center justify-between">
              <div>
                <span className="text-[10px] uppercase tracking-wider text-emerald-200 font-semibold block">
                  E-Ticket Resmi Cinépolos
                </span>
                <span className="text-sm font-bold">{selectedTicket.booking_code}</span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTicket(null)}
                className="w-7 h-7 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-xs"
              >
                ✕
              </button>
            </div>

            <div className="p-5 space-y-4 text-center">
              <div className="text-left bg-[#FAF9F5] border border-slate-200 rounded-xl p-3.5 text-xs space-y-1.5">
                <div className="font-bold text-slate-900 text-sm">
                  {selectedTicket.movie_title || "Tiket Cinépolos"}
                </div>
                <div className="text-slate-600">
                  {selectedTicket.cinema_name || "Cinépolos"} • {selectedTicket.studio_name || "Studio"}
                </div>
                <div className="text-slate-600">
                  Jam: <strong>{selectedTicket.show_time ? `${String(selectedTicket.show_time).slice(0, 5)} WIB` : "-"}</strong>
                </div>
                <div className="text-slate-600">
                  Kursi: <strong className="text-amber-700">{selectedTicket.seats_list || "-"}</strong>
                </div>
              </div>

              <div className="py-2 border-t border-dashed border-slate-300 flex flex-col items-center">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={`QR Code ${selectedTicket.booking_code}`}
                    className="w-48 h-48 rounded-xl border border-slate-200 p-2 bg-white"
                  />
                ) : (
                  <div className="w-48 h-48 flex items-center justify-center text-xs text-slate-400">
                    Membuat QR Code...
                  </div>
                )}
                <p className="mt-2 text-[11px] text-slate-500">
                  Tunjukkan QR Code ini kepada petugas gate untuk di-scan.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedTicket(null)}
                className="w-full rounded-full bg-[#18181B] hover:bg-[#27272A] py-2.5 text-xs font-bold text-white"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
