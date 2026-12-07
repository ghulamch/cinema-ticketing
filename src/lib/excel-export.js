import { BRAND, BRAND_SLUG } from "@/lib/brand";

const BRAND_TITLE = BRAND.brandName || BRAND_SLUG.charAt(0).toUpperCase() + BRAND_SLUG.slice(1);

function normalizeFilename(filename, defaultBase) {
  const base = (filename || defaultBase).replace(/\.(xls|xlsx)$/i, "");
  return `${base}.xlsx`;
}

async function requestStyledExcel(type, rows, options, defaultBase) {
  if (!Array.isArray(rows) || rows.length === 0) return false;
  const filename = normalizeFilename(options?.filename, defaultBase);

  const res = await fetch("/api/admin/export-excel", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      type,
      rows,
      options: { ...options, filename },
    }),
  });

  if (!res.ok) {
    let message = "Gagal mengekspor file Excel.";
    try {
      const json = await res.json();
      if (json?.error) message = json.error;
    } catch {
      // Ignore parse failure on binary error response
    }
    throw new Error(message);
  }

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

export async function exportTransactionsToExcel(transactions = [], options = {}) {
  return requestStyledExcel("transactions", transactions, options, `Laporan_Transaksi_${BRAND_TITLE}`);
}

export async function exportSlotsToExcel(slots = [], options = {}) {
  return requestStyledExcel("schedules", slots, options, `Sesi_Waktu_${BRAND_TITLE}`);
}

export async function exportSpacesToExcel(spaces = [], options = {}) {
  return requestStyledExcel("movies", spaces, options, `Katalog_Ruang_${BRAND_TITLE}`);
}

export async function exportVenueToExcel(rooms = [], options = {}) {
  return requestStyledExcel("cinemas", rooms, options, `Profil_Zona_Meja_${BRAND_TITLE}`);
}

export async function exportSchedulesToExcel(schedules = [], options = {}) {
  return requestStyledExcel("schedules", schedules, options, `Sesi_Waktu_${BRAND_TITLE}`);
}

export async function exportMoviesToExcel(movies = [], options = {}) {
  return requestStyledExcel("movies", movies, options, `Katalog_Ruang_${BRAND_TITLE}`);
}

export async function exportCinemasToExcel(cinemas = [], options = {}) {
  return requestStyledExcel("cinemas", cinemas, options, `Profil_Zona_Meja_${BRAND_TITLE}`);
}

export async function exportUsersToExcel(users = [], options = {}) {
  return requestStyledExcel("users", users, options, `Data_Pengguna_${BRAND_TITLE}`);
}

export async function exportScanLogsToExcel(logs = [], options = {}) {
  return requestStyledExcel("scan_logs", logs, options, `Log_Validasi_Tiket_${BRAND_TITLE}`);
}

export async function exportAuditLogsToExcel(logs = [], options = {}) {
  return requestStyledExcel("audit_logs", logs, options, `Audit_Log_${BRAND_TITLE}`);
}
