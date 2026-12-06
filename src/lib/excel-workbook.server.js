import fs from "fs/promises";
import path from "path";
import ExcelJS from "exceljs";

const DEFAULT_BRAND = {
  brandName: "Cinémora",
  accentColor: "#B87355",
  primaryTeal: "#0B1F44",
};

const BRAND_PATH = path.join(process.cwd(), "src", "config", "brand.json");

async function loadLiveBrand() {
  try {
    const raw = await fs.readFile(BRAND_PATH, "utf-8");
    return { ...DEFAULT_BRAND, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_BRAND;
  }
}

function hexToArgb(hex, fallback = "0B1F44") {
  const clean = String(hex || "").replace(/^#/, "").trim();
  if (/^[0-9a-fA-F]{6}$/.test(clean)) return `FF${clean.toUpperCase()}`;
  return `FF${fallback}`;
}

function mixArgb(hex, whiteRatio = 0.9) {
  const clean = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return "FFF1F5F9";
  const r = Math.round(parseInt(clean.slice(0, 2), 16) * (1 - whiteRatio) + 255 * whiteRatio);
  const g = Math.round(parseInt(clean.slice(2, 4), 16) * (1 - whiteRatio) + 255 * whiteRatio);
  const b = Math.round(parseInt(clean.slice(4, 6), 16) * (1 - whiteRatio) + 255 * whiteRatio);
  return `FF${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase()}`;
}

function buildTheme(brand) {
  const primaryHex = brand.primaryTeal || "#0B1F44";
  const accentHex = brand.accentColor || "#B87355";
  return {
    brandTitle: brand.brandName || "Cinémora",
    primary: hexToArgb(primaryHex, "0B1F44"),
    primarySoft: mixArgb(primaryHex, 0.93),
    accent: hexToArgb(accentHex, "B87355"),
    accentSoft: mixArgb(accentHex, 0.9),
    white: "FFFFFFFF",
    zebra: "FFF8FAFC",
    surface: "FFF1F5F9",
    border: "FFE2E8F0",
    borderStrong: "FFCBD5E1",
    ink: "FF0F172A",
    inkMuted: "FF475569",
    inkSubtle: "FF64748B",
  };
}

const STATUS_STYLES = {
  PAID: { fill: "FFECFDF5", font: "FF065F46", label: "LUNAS" },
  LUNAS: { fill: "FFECFDF5", font: "FF065F46", label: "LUNAS" },
  OPEN: { fill: "FFECFDF5", font: "FF065F46", label: "OPEN" },
  NOW_SHOWING: { fill: "FFECFDF5", font: "FF065F46", label: "Sedang Tayang" },
  "SUDAH CHECK-IN": { fill: "FFECFDF5", font: "FF065F46", label: "SUDAH CHECK-IN" },
  "SUDAH CHECK-IN / LUNAS": { fill: "FFECFDF5", font: "FF065F46", label: "SUDAH CHECK-IN / LUNAS" },
  TERVERIFIKASI: { fill: "FFECFDF5", font: "FF065F46", label: "TERVERIFIKASI" },
  PENDING: { fill: "FFFFFBEB", font: "FF92400E", label: "MENUNGGU" },
  MENUNGGU: { fill: "FFFFFBEB", font: "FF92400E", label: "MENUNGGU" },
  ADVANCE: { fill: "FFFFFBEB", font: "FF92400E", label: "Advance Ticket" },
  ADVANCE_TICKET: { fill: "FFFFFBEB", font: "FF92400E", label: "Advance Ticket" },
  UPCOMING: { fill: "FFFFFBEB", font: "FF92400E", label: "Akan Tayang" },
  CANCELLED: { fill: "FFFFF1F2", font: "FF9F1239", label: "BATAL" },
  EXPIRED: { fill: "FFFFF1F2", font: "FF9F1239", label: "KADALUARSA" },
  BATAL: { fill: "FFFFF1F2", font: "FF9F1239", label: "BATAL" },
  CLOSED: { fill: "FFFFF1F2", font: "FF9F1239", label: "CLOSED" },
  ADMIN: { fill: "FFF5F3FF", font: "FF5B21B6", label: "Admin Pusat" },
  PETUGAS_BIOSKOP: { fill: "FFFFFBEB", font: "FF92400E", label: "Admin Cabang" },
  OFFICER: { fill: "FFFFFBEB", font: "FF92400E", label: "Admin Cabang" },
  PETUGAS_OUTLET: { fill: "FFEFF6FF", font: "FF1D4ED8", label: "Kasir" },
  USER: { fill: "FFF1F5F9", font: "FF334155", label: "Member" },
};

function sanitizeCell(val) {
  if (typeof val !== "string") return val;
  if (/^[=+\-@\t\r]/.test(val)) return `'${val}`;
  return val;
}

function getColLetter(colNumber) {
  let num = colNumber;
  let str = "";
  while (num > 0) {
    const rem = (num - 1) % 26;
    str = String.fromCharCode(65 + rem) + str;
    num = Math.floor((num - 1) / 26);
  }
  return str;
}

function formatPrintedAt() {
  return `${new Date().toLocaleString("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })} WIB`;
}

function buildStyledSheet(
  wb,
  theme,
  {
    sheetName,
    reportTitle,
    subtitle = "Laporan Operasional Resmi",
    filterSummary = "Semua Data",
    exportedBy = "Admin",
    kpis = [],
    columns = [],
    rows = [],
    footerBuilder = null,
  }
) {
  const totalCols = Math.max(columns.length, 4);
  const lastColLetter = getColLetter(totalCols);

  const ws = wb.addWorksheet(sheetName.slice(0, 31), {
    views: [{ showGridLines: true }],
    pageSetup: {
      orientation: totalCols >= 7 ? "landscape" : "portrait",
      paperSize: 9,
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.25, footer: 0.25 },
    },
  });

  ws.columns = columns.map((c) => ({ width: c.width || 16 }));

  // Row 1: Primary Brand Banner
  ws.mergeCells(`A1:${lastColLetter}1`);
  ws.getRow(1).height = 34;
  const titleCell = ws.getCell("A1");
  titleCell.value = `${theme.brandTitle.toUpperCase()}  •  ${reportTitle.toUpperCase()}`;
  titleCell.font = { name: "Calibri", size: 14, bold: true, color: { argb: theme.white } };
  titleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: theme.primary } };
  titleCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };

  // Row 2: Accent Bar & Subtitle
  ws.mergeCells(`A2:${lastColLetter}2`);
  ws.getRow(2).height = 22;
  const subCell = ws.getCell("A2");
  subCell.value = subtitle;
  subCell.font = { name: "Calibri", size: 10, bold: true, color: { argb: theme.white } };
  subCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: theme.accent } };
  subCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };

  // Row 3: Active Filters + Print Metadata
  const splitCol = Math.max(2, Math.floor(totalCols * 0.65));
  const splitLetter = getColLetter(splitCol);
  const rightStartLetter = getColLetter(splitCol + 1);

  ws.mergeCells(`A3:${splitLetter}3`);
  ws.getRow(3).height = 22;
  const filterCell = ws.getCell("A3");
  filterCell.value = `Filter Aktif: ${sanitizeCell(filterSummary)}`;
  filterCell.font = { name: "Calibri", size: 9.5, bold: true, color: { argb: theme.inkMuted } };
  filterCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: theme.surface } };
  filterCell.alignment = { vertical: "middle", horizontal: "left", indent: 1, wrapText: true };

  if (splitCol < totalCols) {
    ws.mergeCells(`${rightStartLetter}3:${lastColLetter}3`);
  }
  const metaCell = ws.getCell(`${rightStartLetter}3`);
  metaCell.value = `Dicetak: ${formatPrintedAt()} (${sanitizeCell(exportedBy)})`;
  metaCell.font = { name: "Calibri", size: 9, italic: true, color: { argb: theme.inkSubtle } };
  metaCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: theme.surface } };
  metaCell.alignment = { vertical: "middle", horizontal: "right", indent: 1 };

  for (let c = 1; c <= totalCols; c += 1) {
    ws.getRow(3).getCell(c).border = {
      bottom: { style: "thin", color: { argb: theme.borderStrong } },
    };
  }

  let currentRowIdx = 4;

  // Optional KPI Strip
  if (kpis.length > 0) {
    ws.getRow(currentRowIdx).height = 8;
    currentRowIdx += 1;

    const kpiLabelRow = ws.getRow(currentRowIdx);
    const kpiValueRow = ws.getRow(currentRowIdx + 1);
    kpiLabelRow.height = 17;
    kpiValueRow.height = 24;

    const span = Math.max(1, Math.floor(totalCols / kpis.length));
    kpis.forEach((kpi, idx) => {
      const startCol = idx * span + 1;
      const endCol = idx === kpis.length - 1 ? totalCols : Math.min(totalCols, (idx + 1) * span);
      if (startCol > totalCols) return;
      const sLet = getColLetter(startCol);
      const eLet = getColLetter(endCol);

      if (endCol > startCol) {
        ws.mergeCells(`${sLet}${currentRowIdx}:${eLet}${currentRowIdx}`);
        ws.mergeCells(`${sLet}${currentRowIdx + 1}:${eLet}${currentRowIdx + 1}`);
      }

      const lCell = ws.getCell(`${sLet}${currentRowIdx}`);
      lCell.value = kpi.label.toUpperCase();
      lCell.font = { name: "Calibri", size: 8.5, bold: true, color: { argb: theme.inkSubtle } };
      lCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: theme.primarySoft } };
      lCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };

      const vCell = ws.getCell(`${sLet}${currentRowIdx + 1}`);
      vCell.value = sanitizeCell(kpi.value);
      vCell.font = {
        name: "Calibri",
        size: 12,
        bold: true,
        color: { argb: kpi.accent ? theme.accent : theme.primary },
      };
      if (kpi.numFmt) vCell.numFmt = kpi.numFmt;
      vCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: theme.primarySoft } };
      vCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };

      for (let c = startCol; c <= endCol; c += 1) {
        kpiLabelRow.getCell(c).border = {
          top: { style: "thin", color: { argb: theme.borderStrong } },
          left: c === startCol ? { style: "thin", color: { argb: theme.borderStrong } } : undefined,
          right: c === endCol ? { style: "thin", color: { argb: theme.borderStrong } } : undefined,
        };
        kpiValueRow.getCell(c).border = {
          bottom: { style: "medium", color: { argb: kpi.accent ? theme.accent : theme.primary } },
          left: c === startCol ? { style: "thin", color: { argb: theme.borderStrong } } : undefined,
          right: c === endCol ? { style: "thin", color: { argb: theme.borderStrong } } : undefined,
        };
      }
    });

    currentRowIdx += 2;
  }

  ws.getRow(currentRowIdx).height = 10;
  currentRowIdx += 1;

  // Table Header Row
  const headerRowIdx = currentRowIdx;
  const headerRow = ws.getRow(headerRowIdx);
  headerRow.height = 28;
  columns.forEach((col, cIdx) => {
    const cell = headerRow.getCell(cIdx + 1);
    cell.value = col.header;
    cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: theme.white } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: theme.primary } };
    cell.alignment = {
      vertical: "middle",
      horizontal: col.headerAlign || col.align || "left",
      wrapText: true,
      indent: (col.headerAlign || col.align || "left") === "left" ? 1 : 0,
    };
    cell.border = {
      top: { style: "thin", color: { argb: theme.primary } },
      bottom: { style: "medium", color: { argb: theme.accent } },
      left: { style: "thin", color: { argb: theme.borderStrong } },
      right: { style: "thin", color: { argb: theme.borderStrong } },
    };
  });

  ws.views = [{ state: "frozen", ySplit: headerRowIdx, showGridLines: true }];
  ws.autoFilter = {
    from: { row: headerRowIdx, column: 1 },
    to: { row: headerRowIdx, column: totalCols },
  };

  currentRowIdx += 1;
  const firstDataRowIdx = currentRowIdx;

  // Data Rows
  rows.forEach((rowObj, rIdx) => {
    const row = ws.getRow(currentRowIdx);
    row.height = 22;
    const rowFill = rIdx % 2 === 1 ? theme.zebra : theme.white;

    columns.forEach((col, cIdx) => {
      const cell = row.getCell(cIdx + 1);
      const rawVal = typeof col.value === "function" ? col.value(rowObj, rIdx) : rowObj[col.key];
      const val = sanitizeCell(rawVal);

      if (col.statusBadge) {
        const key = String(val || "").trim().toUpperCase();
        const badge = STATUS_STYLES[key];
        cell.value = badge ? badge.label : val || "-";
        cell.font = {
          name: "Calibri",
          size: 9.5,
          bold: true,
          color: { argb: badge ? badge.font : theme.inkMuted },
        };
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: badge ? badge.fill : rowFill },
        };
        cell.alignment = { vertical: "middle", horizontal: "center" };
      } else {
        cell.value = val ?? "-";
        cell.font = {
          name: "Calibri",
          size: 10,
          bold: Boolean(col.bold),
          color: { argb: col.muted ? theme.inkMuted : theme.ink },
        };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: rowFill } };
        cell.alignment = {
          vertical: "middle",
          horizontal: col.align || "left",
          wrapText: Boolean(col.wrap),
          indent: (col.align || "left") === "left" ? 1 : 0,
        };
        if (col.numFmt) cell.numFmt = col.numFmt;
      }

      cell.border = {
        top: { style: "hair", color: { argb: theme.border } },
        bottom: { style: "thin", color: { argb: theme.border } },
        left: { style: "thin", color: { argb: theme.border } },
        right: { style: "thin", color: { argb: theme.border } },
      };
    });

    currentRowIdx += 1;
  });

  const lastDataRowIdx = currentRowIdx - 1;

  if (footerBuilder && rows.length > 0) {
    const footerRow = ws.getRow(currentRowIdx);
    footerRow.height = 26;
    const footerCells = footerBuilder({ firstDataRowIdx, lastDataRowIdx, footerRowIdx: currentRowIdx });

    columns.forEach((col, cIdx) => {
      const cell = footerRow.getCell(cIdx + 1);
      const spec = footerCells[col.key];
      cell.value = spec && spec.value !== undefined ? spec.value : "";
      cell.font = {
        name: "Calibri",
        size: 10.5,
        bold: true,
        color: { argb: spec?.accent ? theme.accent : theme.primary },
      };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: theme.surface } };
      cell.alignment = {
        vertical: "middle",
        horizontal: spec?.align || col.align || "left",
        indent: (spec?.align || col.align || "left") === "left" ? 1 : 0,
      };
      if (spec?.numFmt || col.numFmt) cell.numFmt = spec?.numFmt || col.numFmt;
      cell.border = {
        top: { style: "medium", color: { argb: theme.primary } },
        bottom: { style: "double", color: { argb: theme.primary } },
        left: { style: "thin", color: { argb: theme.borderStrong } },
        right: { style: "thin", color: { argb: theme.borderStrong } },
      };
    });
  }

  return ws;
}

export async function buildExcelBuffer(type, rows = [], options = {}) {
  const brand = await loadLiveBrand();
  const theme = buildTheme(brand);
  const wb = new ExcelJS.Workbook();
  wb.creator = theme.brandTitle;
  wb.created = new Date();

  if (type === "transactions") {
    const {
      cinemaName = "Semua Bioskop",
      dateRange = "",
      statusFilter = "Semua Status",
      searchQuery = "",
      exportedBy = "Admin",
      meta = null,
    } = options;

    const paidRows = rows.filter((t) => (t.booking_status || t.status) === "PAID");
    const pendingRows = rows.filter((t) => (t.booking_status || t.status) === "PENDING");
    const totalRevenue =
      meta?.totalRevenue ??
      paidRows.reduce((sum, t) => sum + Number(t.total_amount ?? t.total_price ?? t.amount_paid ?? 0), 0);
    const totalTickets =
      meta?.totalTickets ?? paidRows.reduce((sum, t) => sum + Number(t.total_tickets || 0), 0);

    const filterParts = [
      dateRange ? `Periode: ${dateRange}` : null,
      `Cabang: ${cinemaName}`,
      `Status: ${statusFilter}`,
      searchQuery ? `Cari: "${searchQuery}"` : null,
    ].filter(Boolean);

    buildStyledSheet(wb, theme, {
      sheetName: "Laporan Transaksi",
      reportTitle: "Laporan Transaksi & Penjualan Tiket",
      subtitle: "Ringkasan Pemesanan Tiket, Status Pembayaran, dan Realisasi Omzet Lunas",
      filterSummary: filterParts.join("  |  "),
      exportedBy,
      kpis: [
        { label: "Total Order", value: meta?.totalCount ?? rows.length, numFmt: "#,##0" },
        { label: "Order Lunas", value: meta?.paidCount ?? paidRows.length, numFmt: "#,##0" },
        { label: "Menunggu Bayar", value: meta?.pendingCount ?? pendingRows.length, numFmt: "#,##0" },
        { label: "Tiket Terjual (Lunas)", value: totalTickets, numFmt: "#,##0" },
        { label: "Total Omzet Lunas", value: Number(totalRevenue || 0), numFmt: '"Rp "#,##0', accent: true },
      ],
      columns: [
        { key: "no", header: "No", width: 6, align: "center", value: (_, i) => i + 1 },
        { key: "booking_code", header: "Kode Booking", width: 17, align: "center", bold: true },
        {
          key: "created",
          header: "Waktu Transaksi",
          width: 20,
          value: (t) =>
            t.created_at_formatted ||
            (t.created_at ? new Date(t.created_at).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" }) : "-"),
        },
        { key: "customer_name", header: "Nama Pelanggan", width: 22, value: (t) => t.customer_name || t.user_name || "Tamu" },
        {
          key: "contact",
          header: "No. HP / Email",
          width: 20,
          muted: true,
          value: (t) =>
            (t.customer_phone && t.customer_phone !== "-" ? t.customer_phone : t.customer_email || t.user_email) || "-",
        },
        { key: "cinema_name", header: "Bioskop", width: 22, value: (t) => t.cinema_name || cinemaName },
        { key: "studio_name", header: "Studio", width: 16, value: (t) => t.studio_name || t.studio || "-" },
        { key: "movie_title", header: "Film", width: 26, bold: true },
        {
          key: "showtime",
          header: "Jadwal Tayang",
          width: 20,
          align: "center",
          value: (t) => `${t.show_date || "-"} ${t.start_time || t.show_time || ""}`.trim(),
        },
        {
          key: "seats",
          header: "Kursi",
          width: 16,
          align: "center",
          value: (t) => (Array.isArray(t.seats) ? t.seats.join(", ") : t.seats_booked || t.seats || "-"),
        },
        { key: "total_tickets", header: "Tiket", width: 9, align: "center", numFmt: "#,##0", value: (t) => Number(t.total_tickets || 0) },
        { key: "payment_method", header: "Metode Bayar", width: 15, align: "center", value: (t) => t.payment_method || "QRIS" },
        {
          key: "total_amount",
          header: "Total Bayar",
          width: 17,
          align: "right",
          bold: true,
          numFmt: '"Rp "#,##0',
          value: (t) => Number(t.total_amount ?? t.total_price ?? t.amount_paid ?? 0),
        },
        { key: "booking_status", header: "Status", width: 14, statusBadge: true, value: (t) => t.booking_status || t.status || "PAID" },
      ],
      rows,
      footerBuilder: ({ firstDataRowIdx, lastDataRowIdx }) => ({
        booking_code: { value: "TOTAL RINGKASAN", align: "left" },
        total_tickets: { value: { formula: `SUM(K${firstDataRowIdx}:K${lastDataRowIdx})` }, numFmt: "#,##0" },
        total_amount: { value: { formula: `SUM(M${firstDataRowIdx}:M${lastDataRowIdx})` }, numFmt: '"Rp "#,##0', accent: true },
        booking_status: { value: `${paidRows.length} Lunas`, align: "center" },
      }),
    });
  } else if (type === "schedules") {
    const { cinemaName = "Semua Bioskop", date = "", exportedBy = "Admin" } = options;
    const uniqueMovies = new Set(rows.map((s) => s.movie_title).filter(Boolean)).size;
    const uniqueStudios = new Set(rows.map((s) => `${s.cinema_name}-${s.studio_name}`)).size;
    const avgPrice =
      rows.length > 0
        ? Math.round(
            rows.reduce((sum, s) => sum + Number(s.price ?? s.effective_price ?? s.base_price ?? 0), 0) / rows.length
          )
        : 0;

    buildStyledSheet(wb, theme, {
      sheetName: "Jadwal Tayang",
      reportTitle: "Jadwal Penayangan Bioskop",
      subtitle: "Daftar Sesi Penayangan Aktif Sesuai Filter Cabang & Tanggal",
      filterSummary: `Tanggal: ${date || "Semua"}  |  Cabang: ${cinemaName}`,
      exportedBy,
      kpis: [
        { label: "Total Sesi", value: rows.length, numFmt: "#,##0" },
        { label: "Judul Film Tayang", value: uniqueMovies, numFmt: "#,##0" },
        { label: "Studio Beroperasi", value: uniqueStudios, numFmt: "#,##0" },
        { label: "Rata-Rata HTM", value: avgPrice, numFmt: '"Rp "#,##0', accent: true },
      ],
      columns: [
        { key: "no", header: "No", width: 6, align: "center", value: (_, i) => i + 1 },
        { key: "movie_title", header: "Judul Film", width: 28, bold: true },
        { key: "cinema_name", header: "Bioskop", width: 24, value: (s) => s.cinema_name || cinemaName },
        { key: "studio_name", header: "Studio", width: 18 },
        { key: "show_date", header: "Tanggal", width: 14, align: "center" },
        { key: "start_time", header: "Mulai", width: 11, align: "center", value: (s) => String(s.start_time || s.show_time || "-").slice(0, 5) },
        { key: "end_time", header: "Selesai", width: 11, align: "center", value: (s) => String(s.end_time || "-").slice(0, 5) },
        {
          key: "price",
          header: "Harga Tiket",
          width: 16,
          align: "right",
          bold: true,
          numFmt: '"Rp "#,##0',
          value: (s) => Number(s.price ?? s.effective_price ?? s.base_price ?? 0),
        },
        { key: "status", header: "Status", width: 13, statusBadge: true, value: (s) => s.status || "OPEN" },
      ],
      rows,
      footerBuilder: () => ({
        movie_title: { value: `TOTAL ${rows.length} SESI PENAYANGAN`, align: "left" },
        price: { value: avgPrice, numFmt: '"Avg Rp "#,##0', accent: true },
      }),
    });
  } else if (type === "movies") {
    const { statusFilter = "Semua Status", searchQuery = "", exportedBy = "Admin" } = options;
    const nowCount = rows.filter((m) => m.status === "NOW_SHOWING").length;
    const advCount = rows.filter((m) => m.status !== "NOW_SHOWING").length;
    const filterParts = [`Status: ${statusFilter}`, searchQuery ? `Cari: "${searchQuery}"` : null].filter(Boolean);

    buildStyledSheet(wb, theme, {
      sheetName: "Katalog Film",
      reportTitle: "Katalog & Jadwal Film",
      subtitle: "Daftar Film Terkurasi Sesuai Filter Pencarian & Status Tayang",
      filterSummary: filterParts.join("  |  "),
      exportedBy,
      kpis: [
        { label: "Total Film", value: rows.length, numFmt: "#,##0" },
        { label: "Sedang Tayang", value: nowCount, numFmt: "#,##0" },
        { label: "Advance / Segera", value: advCount, numFmt: "#,##0", accent: true },
      ],
      columns: [
        { key: "no", header: "No", width: 6, align: "center", value: (_, i) => i + 1 },
        { key: "title", header: "Judul Film", width: 32, bold: true },
        { key: "genre", header: "Genre", width: 22 },
        { key: "duration_minutes", header: "Durasi (Menit)", width: 15, align: "center", numFmt: '#,##0" m"', value: (m) => Number(m.duration_minutes || m.duration || 0) },
        { key: "age_rating", header: "Rating Usia", width: 13, align: "center", value: (m) => m.age_rating || m.rating || "-" },
        { key: "badge_format", header: "Format", width: 14, align: "center", value: (m) => m.badge_format || m.format || "2D" },
        { key: "schedule_count", header: "Jumlah Sesi", width: 13, align: "center", numFmt: "#,##0", value: (m) => Number(m.schedule_count || 0) },
        { key: "status", header: "Status", width: 17, statusBadge: true, value: (m) => m.status || "NOW_SHOWING" },
      ],
      rows,
      footerBuilder: ({ firstDataRowIdx, lastDataRowIdx }) => ({
        title: { value: `TOTAL ${rows.length} JUDUL FILM`, align: "left" },
        schedule_count: { value: { formula: `SUM(G${firstDataRowIdx}:G${lastDataRowIdx})` }, numFmt: "#,##0", accent: true },
      }),
    });
  } else if (type === "cinemas") {
    const { studios = [], exportedBy = "Admin" } = options;
    const totalStudios =
      studios.length > 0
        ? studios.length
        : rows.reduce((sum, c) => sum + Number(c.studio_count || c.studios?.length || 0), 0);

    buildStyledSheet(wb, theme, {
      sheetName: "Cabang Bioskop",
      reportTitle: "Direktori Cabang Bioskop",
      subtitle: "Daftar Lengkap Cabang, Kota Operasional, dan Alamat Outlet",
      filterSummary: `Semua Cabang Aktif (${rows.length} Outlet)`,
      exportedBy,
      kpis: [
        { label: "Total Cabang", value: rows.length, numFmt: "#,##0" },
        { label: "Total Kota", value: new Set(rows.map((c) => c.city).filter(Boolean)).size, numFmt: "#,##0" },
        { label: "Total Studio", value: totalStudios, numFmt: "#,##0", accent: true },
      ],
      columns: [
        { key: "no", header: "No", width: 6, align: "center", value: (_, i) => i + 1 },
        { key: "name", header: "Nama Bioskop", width: 28, bold: true },
        { key: "city", header: "Kota", width: 18, align: "center" },
        { key: "address", header: "Alamat Lengkap", width: 44, wrap: true },
        {
          key: "studio_count",
          header: "Jumlah Studio",
          width: 15,
          align: "center",
          numFmt: "#,##0",
          value: (c) =>
            studios.length > 0
              ? studios.filter((s) => Number(s.cinema_id) === Number(c.id)).length
              : Number(c.studio_count || c.studios?.length || 0),
        },
      ],
      rows,
      footerBuilder: ({ firstDataRowIdx, lastDataRowIdx }) => ({
        name: { value: `TOTAL ${rows.length} CABANG BIOSKOP`, align: "left" },
        studio_count: { value: { formula: `SUM(E${firstDataRowIdx}:E${lastDataRowIdx})` }, numFmt: "#,##0", accent: true },
      }),
    });

    if (studios.length > 0) {
      const cinemaNameMap = new Map(rows.map((c) => [Number(c.id), c.name]));
      buildStyledSheet(wb, theme, {
        sheetName: "Daftar Studio",
        reportTitle: "Daftar Studio & Harga Dasar",
        subtitle: "Rincian Kapasitas Kursi, Kelas Studio, dan Tarif HTM per Cabang",
        filterSummary: `Seluruh Studio Terdaftar (${studios.length} Studio)`,
        exportedBy,
        kpis: [
          { label: "Total Studio", value: studios.length, numFmt: "#,##0" },
          {
            label: "Total Kapasitas Kursi",
            value: studios.reduce((sum, s) => sum + Number(s.total_capacity || 0), 0),
            numFmt: "#,##0",
            accent: true,
          },
        ],
        columns: [
          { key: "no", header: "No", width: 6, align: "center", value: (_, i) => i + 1 },
          { key: "cinema", header: "Bioskop", width: 26, value: (s) => s.cinema_name || cinemaNameMap.get(Number(s.cinema_id)) || "-" },
          { key: "name", header: "Nama Studio", width: 20, bold: true },
          { key: "studio_type", header: "Kelas", width: 14, align: "center", value: (s) => s.studio_type || "REGULER" },
          { key: "total_capacity", header: "Kapasitas Kursi", width: 15, align: "center", numFmt: "#,##0", value: (s) => Number(s.total_capacity || 0) },
          { key: "weekday_price", header: "HTM Weekday", width: 16, align: "right", numFmt: '"Rp "#,##0', value: (s) => Number(s.weekday_price || 35000) },
          { key: "weekend_surcharge", header: "Surcharge Weekend", width: 18, align: "right", numFmt: '"Rp "#,##0', value: (s) => Number(s.weekend_surcharge || 0) },
        ],
        rows: studios,
        footerBuilder: ({ firstDataRowIdx, lastDataRowIdx }) => ({
          cinema: { value: `TOTAL ${studios.length} STUDIO`, align: "left" },
          total_capacity: { value: { formula: `SUM(E${firstDataRowIdx}:E${lastDataRowIdx})` }, numFmt: "#,##0", accent: true },
        }),
      });
    }
  } else if (type === "users") {
    const { roleFilterLabel = "Semua Role", exportedBy = "Admin" } = options;
    const staffCount = rows.filter((u) => u.role !== "USER").length;
    const memberCount = rows.filter((u) => u.role === "USER").length;

    buildStyledSheet(wb, theme, {
      sheetName: "Pengguna & Staf",
      reportTitle: "Direktori Pengguna & Staf Operasional",
      subtitle: "Daftar Akun Staf Pusat, Admin Cabang, Kasir Outlet, dan Member",
      filterSummary: `Role: ${roleFilterLabel}`,
      exportedBy,
      kpis: [
        { label: "Total Akun", value: rows.length, numFmt: "#,##0" },
        { label: "Staf Operasional", value: staffCount, numFmt: "#,##0", accent: true },
        { label: "Member Terdaftar", value: memberCount, numFmt: "#,##0" },
      ],
      columns: [
        { key: "no", header: "No", width: 6, align: "center", value: (_, i) => i + 1 },
        { key: "name", header: "Nama Lengkap", width: 26, bold: true },
        { key: "email", header: "Email", width: 28 },
        { key: "phone_number", header: "No. Telepon", width: 17, align: "center" },
        { key: "role", header: "Role Akun", width: 16, statusBadge: true, value: (u) => u.role || "USER" },
        {
          key: "cinema_name",
          header: "Cabang Penugasan",
          width: 26,
          value: (u) => (u.role === "ADMIN" ? "Pusat (Semua Cabang)" : u.cinema_name || "-"),
        },
        {
          key: "created_at",
          header: "Terdaftar Sejak",
          width: 16,
          align: "center",
          value: (u) => (u.created_at ? new Date(u.created_at).toLocaleDateString("id-ID") : "-"),
        },
      ],
      rows,
    });
  } else if (type === "scan_logs") {
    const { cinemaName = "Semua Bioskop", exportedBy = "Petugas Gate" } = options;

    buildStyledSheet(wb, theme, {
      sheetName: "Log Validasi Gate",
      reportTitle: "Log Validasi & Check-In Tiket Gate",
      subtitle: "Catatan Verifikasi QR Tiket Penonton di Pintu Masuk Studio",
      filterSummary: `Cabang: ${cinemaName}`,
      exportedBy,
      kpis: [{ label: "Total Log Tiket", value: rows.length, numFmt: "#,##0", accent: true }],
      columns: [
        { key: "no", header: "No", width: 6, align: "center", value: (_, i) => i + 1 },
        { key: "booking_code", header: "Kode Booking", width: 17, align: "center", bold: true },
        { key: "customer_name", header: "Pelanggan", width: 22 },
        { key: "movie_title", header: "Film", width: 26, bold: true },
        { key: "cinema_name", header: "Bioskop", width: 22, value: (l) => l.cinema_name || cinemaName },
        { key: "studio_name", header: "Studio", width: 16 },
        { key: "seats", header: "Kursi", width: 16, align: "center" },
        { key: "status", header: "Status", width: 22, statusBadge: true },
        { key: "scanned_by", header: "Petugas", width: 20, value: (l) => l.scanned_by || exportedBy },
        {
          key: "scanned_at",
          header: "Waktu Validasi",
          width: 22,
          align: "center",
          value: (l) => {
            if (!l.scanned_at) return "-";
            const parsed = new Date(l.scanned_at);
            return Number.isNaN(parsed.getTime())
              ? String(l.scanned_at)
              : parsed.toLocaleString("id-ID", { timeZone: "Asia/Jakarta" });
          },
        },
      ],
      rows,
    });
  }

  return wb.xlsx.writeBuffer();
}
