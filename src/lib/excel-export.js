import * as XLSX from "xlsx";
import { BRAND_SLUG } from "@/lib/brand";

const BRAND_TITLE = BRAND_SLUG.charAt(0).toUpperCase() + BRAND_SLUG.slice(1);

function normalizeFilename(filename, defaultBase) {
  const base = (filename || defaultBase).replace(/\.(xls|xlsx)$/i, "");
  return `${base}.xlsx`;
}

function sanitizeCell(val) {
  if (typeof val !== "string") return val;
  if (/^[=+\-@\t\r]/.test(val)) return `'${val}`;
  return val;
}

function saveWorkbook(rows, sheetName, filename, colWidths = []) {
  const safeRows = rows.map((row) => {
    const out = {};
    for (const [k, v] of Object.entries(row)) {
      out[k] = sanitizeCell(v);
    }
    return out;
  });
  const ws = XLSX.utils.json_to_sheet(safeRows);
  if (colWidths.length > 0) {
    ws["!cols"] = colWidths.map((wch) => ({ wch }));
  }
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  XLSX.writeFile(wb, filename);
  return true;
}

export function exportTransactionsToExcel(
  transactions = [],
  { filename = `Laporan_Transaksi_${BRAND_TITLE}.xlsx`, cinemaName = "Semua Bioskop", dateRange = "" } = {}
) {
  if (!transactions || transactions.length === 0) return false;
  const rows = transactions.map((t, idx) => ({
    No: idx + 1,
    "Kode Booking": t.booking_code || "-",
    "Nama Pelanggan": t.customer_name || t.user_name || "Tamu",
    "No. HP / Email":
      (t.customer_phone && t.customer_phone !== "-" ? t.customer_phone : t.customer_email || t.user_email) || "-",
    Film: t.movie_title || "-",
    Bioskop: t.cinema_name || cinemaName,
    Studio: t.studio_name || t.studio || "-",
    "Tanggal Tayang": t.show_date || "-",
    "Jam Tayang": t.start_time || t.show_time || t.showtime || "-",
    Kursi: Array.isArray(t.seats) ? t.seats.join(", ") : t.seats_booked || t.seats || "-",
    "Total (Rp)": Number(t.total_amount ?? t.total_price ?? t.amount_paid ?? 0),
    "Status Bayar": t.booking_status || t.status || "PAID",
    "Waktu Transaksi": t.created_at_formatted || (t.created_at ? new Date(t.created_at).toLocaleString("id-ID") : "-"),
  }));

  return saveWorkbook(
    rows,
    "Transaksi",
    normalizeFilename(filename, `Laporan_Transaksi_${BRAND_TITLE}`),
    [6, 16, 22, 22, 26, 22, 16, 14, 12, 16, 14, 14, 22]
  );
}

export function exportSchedulesToExcel(
  schedules = [],
  { filename = `Jadwal_Tayang_${BRAND_TITLE}.xlsx`, cinemaName = "Semua Bioskop" } = {}
) {
  if (!schedules || schedules.length === 0) return false;
  const rows = schedules.map((s, idx) => ({
    No: idx + 1,
    Film: s.movie_title || "-",
    Bioskop: s.cinema_name || cinemaName,
    Studio: s.studio_name || "-",
    Tanggal: s.show_date || "-",
    "Jam Mulai": s.start_time || s.show_time || "-",
    "Jam Selesai": s.end_time || "-",
    "Harga Tiket (Rp)": Number(s.price ?? s.effective_price ?? s.base_price ?? 0),
    Status: s.status || "OPEN",
  }));

  return saveWorkbook(
    rows,
    "Jadwal Tayang",
    normalizeFilename(filename, `Jadwal_Tayang_${BRAND_TITLE}`),
    [6, 26, 22, 16, 14, 12, 12, 16, 12]
  );
}

export function exportMoviesToExcel(
  movies = [],
  { filename = `Katalog_Film_${BRAND_TITLE}.xlsx` } = {}
) {
  if (!movies || movies.length === 0) return false;
  const rows = movies.map((m, idx) => ({
    No: idx + 1,
    "Judul Film": m.title || "-",
    Genre: m.genre || "-",
    "Durasi (Menit)": Number(m.duration_minutes || m.duration || 0),
    "Rating Usia": m.age_rating || m.rating || "-",
    Format: m.badge_format || m.format || "2D",
    Status: m.status || "NOW_SHOWING",
  }));

  return saveWorkbook(
    rows,
    "Katalog Film",
    normalizeFilename(filename, `Katalog_Film_${BRAND_TITLE}`),
    [6, 30, 22, 14, 14, 14, 16]
  );
}

export function exportCinemasToExcel(
  cinemas = [],
  { filename = `Master_Bioskop_Studio_${BRAND_TITLE}.xlsx` } = {}
) {
  if (!cinemas || cinemas.length === 0) return false;
  const rows = cinemas.map((c, idx) => ({
    No: idx + 1,
    "Nama Bioskop": c.name || "-",
    Kota: c.city || "-",
    Alamat: c.address || "-",
    "Jumlah Studio": Number(c.studio_count || c.studios?.length || 0),
  }));

  return saveWorkbook(
    rows,
    "Bioskop & Studio",
    normalizeFilename(filename, `Master_Bioskop_Studio_${BRAND_TITLE}`),
    [6, 26, 18, 36, 14]
  );
}

export function exportUsersToExcel(
  users = [],
  { filename = `Data_Pengguna_${BRAND_TITLE}.xlsx` } = {}
) {
  if (!users || users.length === 0) return false;
  const rows = users.map((u, idx) => ({
    No: idx + 1,
    Nama: u.name || "-",
    Email: u.email || "-",
    "No. HP": u.phone_number || "-",
    Role: u.role || "USER",
    Kota: u.city || "-",
  }));

  return saveWorkbook(
    rows,
    "Pengguna",
    normalizeFilename(filename, `Data_Pengguna_${BRAND_TITLE}`),
    [6, 24, 28, 18, 16, 20]
  );
}

export function exportScanLogsToExcel(
  logs = [],
  { filename = `Log_Validasi_Tiket_${BRAND_TITLE}.xlsx` } = {}
) {
  if (!logs || logs.length === 0) return false;
  const rows = logs.map((l, idx) => ({
    No: idx + 1,
    "Kode Booking": l.booking_code || "-",
    Pelanggan: l.customer_name || "-",
    Film: l.movie_title || "-",
    Studio: l.studio_name || "-",
    Kursi: l.seats || "-",
    Status: l.status || "-",
    Waktu: l.scanned_at ? new Date(l.scanned_at).toLocaleString("id-ID") : "-",
  }));

  return saveWorkbook(
    rows,
    "Log Validasi",
    normalizeFilename(filename, `Log_Validasi_Tiket_${BRAND_TITLE}`),
    [6, 16, 22, 26, 16, 16, 22, 22]
  );
}
