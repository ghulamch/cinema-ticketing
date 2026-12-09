import fs from "fs/promises";
import path from "path";
import ExcelJS from "exceljs";

const DEFAULT_BRAND = {
  brandName: "Cinémora",
  accentColor: "#B87355",
  primaryTeal: "#0B1F44",
};

const BRAND_PATH = path.join(process.cwd(), "src", "config", "brand.json");
const FONT_FAMILY = "Segoe UI";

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
    primarySoft: mixArgb(primaryHex, 0.94),
    accent: hexToArgb(accentHex, "B87355"),
    accentSoft: mixArgb(accentHex, 0.92),
    white: "FFFFFFFF",
    zebra: "FFF8FAFC",
    surface: "FFF1F5F9",
    border: "FFE2E8F0",
    borderStrong: "FFCBD5E1",
    ink: "FF0F172A",
    inkMuted: "FF475569",
    inkSubtle: "FF64748B",
    inkFaint: "FF94A3B8",
  };
}

const STATUS_STYLES = {
  PAID: { fill: "FFECFDF5", font: "FF065F46", label: "LUNAS" },
  LUNAS: { fill: "FFECFDF5", font: "FF065F46", label: "LUNAS" },
  OPEN: { fill: "FFECFDF5", font: "FF065F46", label: "OPEN" },
  NOW_SHOWING: { fill: "FFECFDF5", font: "FF065F46", label: "Aktif" },
  "SUDAH CHECK-IN": { fill: "FFECFDF5", font: "FF065F46", label: "SUDAH CHECK-IN" },
  "SUDAH CHECK-IN / LUNAS": { fill: "FFECFDF5", font: "FF065F46", label: "SUDAH CHECK-IN / LUNAS" },
  TERVERIFIKASI: { fill: "FFECFDF5", font: "FF065F46", label: "TERVERIFIKASI" },
  PENDING: { fill: "FFFFFBEB", font: "FF92400E", label: "MENUNGGU" },
  MENUNGGU: { fill: "FFFFFBEB", font: "FF92400E", label: "MENUNGGU" },
  ADVANCE: { fill: "FFFFFBEB", font: "FF92400E", label: "Segera" },
  ADVANCE_TICKET: { fill: "FFFFFBEB", font: "FF92400E", label: "Segera" },
  UPCOMING: { fill: "FFFFFBEB", font: "FF92400E", label: "Segera Hadir" },
  CANCELLED: { fill: "FFFFF1F2", font: "FF9F1239", label: "BATAL" },
  EXPIRED: { fill: "FFFFF1F2", font: "FF9F1239", label: "KADALUARSA" },
  BATAL: { fill: "FFFFF1F2", font: "FF9F1239", label: "BATAL" },
  CLOSED: { fill: "FFFFF1F2", font: "FF9F1239", label: "CLOSED" },
  ADMIN: { fill: "FFF5F3FF", font: "FF5B21B6", label: "Admin" },
  OFFICER: { fill: "FFFFFBEB", font: "FF92400E", label: "Staf" },
  KASIR: { fill: "FFEFF6FF", font: "FF1D4ED8", label: "Kasir" },
  USER: { fill: "FFF1F5F9", font: "FF334155", label: "Member" },
  INSERT: { fill: "FFECFDF5", font: "FF065F46", label: "INSERT" },
  UPDATE: { fill: "FFFFFBEB", font: "FF92400E", label: "UPDATE" },
  DELETE: { fill: "FFFFF1F2", font: "FF9F1239", label: "DELETE" },
  SCHEDULE_DELETED: { fill: "FFFFF1F2", font: "FF9F1239", label: "SCHEDULE_DELETED" },
  TICKET_CHECK_IN: { fill: "FFECFDF5", font: "FF065F46", label: "TICKET_CHECK_IN" },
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

function estimateDisplayLength(val, col) {
  if (val === null || val === undefined) return 1;
  if (typeof val === "number") {
    const formatted = col.numFmt?.includes("Rp")
      ? `Rp ${Math.round(val).toLocaleString("id-ID")}`
      : Math.round(val).toLocaleString("id-ID");
    return formatted.length;
  }
  return String(val).length;
}

function computeAutoWidths(columns, rows) {
  return columns.map((col) => {
    const headerLen = String(col.header || "").length + 5; // reserve space for AutoFilter arrow
    let maxDataLen = 0;
    for (let i = 0; i < rows.length; i += 1) {
      const raw = typeof col.value === "function" ? col.value(rows[i], i) : rows[i][col.key];
      let display = raw;
      if (col.statusBadge) {
        const key = String(raw || "").trim().toUpperCase();
        display = STATUS_STYLES[key]?.label || raw;
      }
      const len = estimateDisplayLength(display, col);
      if (len > maxDataLen) maxDataLen = len;
    }
    const baseMin = col.minWidth || 8;
    const baseMax = col.maxWidth || 44;
    const desired = Math.max(col.width || 10, headerLen, maxDataLen + 3);
    return Math.min(baseMax, Math.max(baseMin, desired));
  });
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
    footerLabelSpan = 2,
    footerBuilder = null,
  }
) {
  const dataColCount = Math.max(columns.length, 4);
  const startCol = 2; // Column B (Column A is clean 3-unit outer margin)
  const endCol = startCol + dataColCount - 1;
  const startLet = getColLetter(startCol);
  const endLet = getColLetter(endCol);

  const ws = wb.addWorksheet(sheetName.slice(0, 31), {
    views: [{ showGridLines: false }],
    pageSetup: {
      orientation: dataColCount >= 7 ? "landscape" : "portrait",
      paperSize: 9,
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: { left: 0.35, right: 0.35, top: 0.45, bottom: 0.45, header: 0.2, footer: 0.2 },
    },
  });

  // Column A gutter + auto-fitted data columns
  const autoWidths = computeAutoWidths(columns, rows);
  ws.columns = [{ width: 3 }, ...autoWidths.map((w) => ({ width: w }))];

  // Top breathing space
  ws.getRow(1).height = 10;

  // Row 2: Clean Executive Brand Title Banner
  ws.mergeCells(`${startLet}2:${endLet}2`);
  ws.getRow(2).height = 36;
  const titleCell = ws.getCell(`${startLet}2`);
  titleCell.value = `${theme.brandTitle.toUpperCase()}   |   ${reportTitle.toUpperCase()}`;
  titleCell.font = { name: FONT_FAMILY, size: 13.5, bold: true, color: { argb: theme.white } };
  titleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: theme.primary } };
  titleCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };

  // Row 3: Crisp 4pt Accent Stripe
  ws.mergeCells(`${startLet}3:${endLet}3`);
  ws.getRow(3).height = 5;
  ws.getCell(`${startLet}3`).fill = { type: "pattern", pattern: "solid", fgColor: { argb: theme.accent } };

  // Row 4: Subtitle + Print Metadata
  const metaSplitCol = startCol + Math.max(1, Math.floor(dataColCount * 0.62)) - 1;
  const metaSplitLet = getColLetter(metaSplitCol);
  const metaRightStartLet = getColLetter(metaSplitCol + 1);

  ws.mergeCells(`${startLet}4:${metaSplitLet}4`);
  ws.getRow(4).height = 24;
  const subCell = ws.getCell(`${startLet}4`);
  subCell.value = subtitle;
  subCell.font = { name: FONT_FAMILY, size: 9.5, bold: true, color: { argb: theme.ink } };
  subCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: theme.zebra } };
  subCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };

  if (metaSplitCol < endCol) {
    ws.mergeCells(`${metaRightStartLet}4:${endLet}4`);
  }
  const printedCell = ws.getCell(`${metaRightStartLet}4`);
  printedCell.value = `Dicetak: ${formatPrintedAt()}  •  ${sanitizeCell(exportedBy)}`;
  printedCell.font = { name: FONT_FAMILY, size: 8.5, italic: true, color: { argb: theme.inkSubtle } };
  printedCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: theme.zebra } };
  printedCell.alignment = { vertical: "middle", horizontal: "right", indent: 1 };

  // Row 5: Active Filters Pill Row
  ws.mergeCells(`${startLet}5:${endLet}5`);
  ws.getRow(5).height = 22;
  const filterCell = ws.getCell(`${startLet}5`);
  filterCell.value = `Filter Aktif:  ${sanitizeCell(filterSummary)}`;
  filterCell.font = { name: FONT_FAMILY, size: 9, color: { argb: theme.inkMuted } };
  filterCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: theme.surface } };
  filterCell.alignment = { vertical: "middle", horizontal: "left", indent: 1, wrapText: true };
  for (let c = startCol; c <= endCol; c += 1) {
    ws.getRow(5).getCell(c).border = {
      bottom: { style: "thin", color: { argb: theme.borderStrong } },
    };
  }

  let currentRowIdx = 6;

  // Separated KPI Cards Strip (with distinct white cards + top accent borders)
  if (kpis.length > 0) {
    ws.getRow(currentRowIdx).height = 10;
    currentRowIdx += 1;

    const labelRow = ws.getRow(currentRowIdx);
    const valueRow = ws.getRow(currentRowIdx + 1);
    labelRow.height = 18;
    valueRow.height = 28;

    const span = Math.max(1, Math.floor(dataColCount / kpis.length));
    kpis.forEach((kpi, idx) => {
      const cStart = startCol + idx * span;
      const cEnd = idx === kpis.length - 1 ? endCol : Math.min(endCol, cStart + span - 1);
      if (cStart > endCol) return;

      // Leave 1 thin visual divider look via borders; merge card cells cleanly
      const sLet = getColLetter(cStart);
      const eLet = getColLetter(cEnd);
      if (cEnd > cStart) {
        ws.mergeCells(`${sLet}${currentRowIdx}:${eLet}${currentRowIdx}`);
        ws.mergeCells(`${sLet}${currentRowIdx + 1}:${eLet}${currentRowIdx + 1}`);
      }

      const lCell = ws.getCell(`${sLet}${currentRowIdx}`);
      lCell.value = kpi.label.toUpperCase();
      lCell.font = { name: FONT_FAMILY, size: 8, bold: true, color: { argb: theme.inkSubtle } };
      lCell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: kpi.accent ? theme.accentSoft : theme.zebra },
      };
      lCell.alignment = { vertical: "bottom", horizontal: "left", indent: 1 };

      const vCell = ws.getCell(`${sLet}${currentRowIdx + 1}`);
      vCell.value = sanitizeCell(kpi.value);
      vCell.font = {
        name: FONT_FAMILY,
        size: 13,
        bold: true,
        color: { argb: kpi.accent ? theme.accent : theme.primary },
      };
      if (kpi.numFmt) vCell.numFmt = kpi.numFmt;
      vCell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: kpi.accent ? theme.accentSoft : theme.white },
      };
      vCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };

      const accentBorder = { style: "medium", color: { argb: kpi.accent ? theme.accent : theme.primary } };
      const cardBorder = { style: "thin", color: { argb: theme.borderStrong } };

      for (let c = cStart; c <= cEnd; c += 1) {
        labelRow.getCell(c).border = {
          top: accentBorder,
          left: c === cStart ? cardBorder : undefined,
          right: c === cEnd ? cardBorder : undefined,
        };
        valueRow.getCell(c).border = {
          bottom: cardBorder,
          left: c === cStart ? cardBorder : undefined,
          right: c === cEnd ? cardBorder : undefined,
        };
      }
    });

    currentRowIdx += 2;
  }

  ws.getRow(currentRowIdx).height = 12;
  currentRowIdx += 1;

  // Table Header Row
  const headerRowIdx = currentRowIdx;
  const headerRow = ws.getRow(headerRowIdx);
  headerRow.height = 30;
  columns.forEach((col, cIdx) => {
    const cell = headerRow.getCell(startCol + cIdx);
    cell.value = col.header;
    cell.font = { name: FONT_FAMILY, size: 9.5, bold: true, color: { argb: theme.white } };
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
      left: { style: "thin", color: { argb: "FF1E3A6E" } },
      right: { style: "thin", color: { argb: "FF1E3A6E" } },
    };
  });

  ws.views = [{ state: "frozen", ySplit: headerRowIdx, showGridLines: false }];
  ws.autoFilter = {
    from: { row: headerRowIdx, column: startCol },
    to: { row: headerRowIdx, column: endCol },
  };

  currentRowIdx += 1;
  const firstDataRowIdx = currentRowIdx;

  // Data Rows (minimalist horizontal dividers + crisp typography)
  rows.forEach((rowObj, rIdx) => {
    const row = ws.getRow(currentRowIdx);
    row.height = 24;
    const rowFill = rIdx % 2 === 1 ? theme.zebra : theme.white;

    columns.forEach((col, cIdx) => {
      const cell = row.getCell(startCol + cIdx);
      const rawVal = typeof col.value === "function" ? col.value(rowObj, rIdx) : rowObj[col.key];
      const val = sanitizeCell(rawVal);

      if (col.statusBadge) {
        const key = String(val || "").trim().toUpperCase();
        const badge = STATUS_STYLES[key];
        cell.value = badge ? badge.label : val || "-";
        cell.font = {
          name: FONT_FAMILY,
          size: 9,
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
          name: FONT_FAMILY,
          size: 9.5,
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
        bottom: { style: "thin", color: { argb: theme.border } },
        left: cIdx === 0 ? { style: "thin", color: { argb: theme.borderStrong } } : undefined,
        right: cIdx === columns.length - 1 ? { style: "thin", color: { argb: theme.borderStrong } } : undefined,
      };
    });

    currentRowIdx += 1;
  });

  const lastDataRowIdx = currentRowIdx - 1;

  // Summary Footer Row (merged label span so "TOTAL RINGKASAN" never clips!)
  if (footerBuilder && rows.length > 0) {
    const footerRow = ws.getRow(currentRowIdx);
    footerRow.height = 28;
    const footerCells = footerBuilder({
      firstDataRowIdx,
      lastDataRowIdx,
      footerRowIdx: currentRowIdx,
      colLetterForKey: (key) => {
        const idx = columns.findIndex((c) => c.key === key);
        return idx >= 0 ? getColLetter(startCol + idx) : startLet;
      },
    });

    if (footerLabelSpan > 1 && dataColCount >= footerLabelSpan) {
      const spanEndLet = getColLetter(startCol + footerLabelSpan - 1);
      ws.mergeCells(`${startLet}${currentRowIdx}:${spanEndLet}${currentRowIdx}`);
    }

    columns.forEach((col, cIdx) => {
      const cell = footerRow.getCell(startCol + cIdx);
      const spec = footerCells[col.key];
      if (cIdx === 0 && footerCells.__label) {
        cell.value = footerCells.__label;
      } else if (cIdx > 0 && cIdx < footerLabelSpan && footerCells.__label) {
        // merged into start cell
      } else {
        cell.value = spec && spec.value !== undefined ? spec.value : "";
      }
      cell.font = {
        name: FONT_FAMILY,
        size: 10,
        bold: true,
        color: { argb: spec?.accent ? theme.accent : theme.primary },
      };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: theme.surface } };
      cell.alignment = {
        vertical: "middle",
        horizontal: cIdx === 0 && footerCells.__label ? "left" : spec?.align || col.align || "left",
        indent: (cIdx === 0 && footerCells.__label ? "left" : spec?.align || col.align || "left") === "left" ? 1 : 0,
      };
      if (spec?.numFmt || (spec?.value !== undefined && col.numFmt)) {
        cell.numFmt = spec?.numFmt || col.numFmt;
      }
      cell.border = {
        top: { style: "medium", color: { argb: theme.primary } },
        bottom: { style: "double", color: { argb: theme.primary } },
        left: cIdx === 0 ? { style: "thin", color: { argb: theme.borderStrong } } : undefined,
        right: cIdx === columns.length - 1 ? { style: "thin", color: { argb: theme.borderStrong } } : undefined,
      };
    });

    currentRowIdx += 1;
  }

  // Subtle footer attribution line
  currentRowIdx += 1;
  ws.mergeCells(`${startLet}${currentRowIdx}:${endLet}${currentRowIdx}`);
  ws.getRow(currentRowIdx).height = 18;
  const noteCell = ws.getCell(`${startLet}${currentRowIdx}`);
  noteCell.value = `Dokumen ini dihasilkan otomatis oleh sistem ${theme.brandTitle}  •  Data sesuai filter aktif pada panel admin.`;
  noteCell.font = { name: FONT_FAMILY, size: 8.5, italic: true, color: { argb: theme.inkFaint } };
  noteCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };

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
      cinemaName = "Semua Lantai",
      dateRange = "",
      statusFilter = "Semua Status",
      searchQuery = "",
      exportedBy = "Admin",
      meta = null,
    } = options;

    const paidRows = rows.filter((t) => (t.booking_status || t.status) === "PAID");
    const pendingRows = rows.filter((t) => (t.booking_status || t.status) === "PENDING");
    const paidRevenue =
      meta?.totalRevenue ??
      paidRows.reduce((sum, t) => sum + Number(t.total_amount ?? t.total_price ?? t.amount_paid ?? 0), 0);
    const paidDesks = paidRows.reduce((sum, t) => sum + Number(t.total_desks ?? t.total_tickets ?? 0), 0);

    const filterParts = [
      dateRange ? `Periode: ${dateRange}` : null,
      `Lantai: ${cinemaName}`,
      `Status: ${statusFilter}`,
      searchQuery ? `Cari: "${searchQuery}"` : null,
    ].filter(Boolean);

    buildStyledSheet(wb, theme, {
      sheetName: "Laporan Transaksi",
      reportTitle: "Laporan Transaksi & Reservasi Ruang",
      subtitle: "Ringkasan Pemesanan Meja/Ruang, Status Pembayaran, dan Realisasi Omzet Lunas",
      filterSummary: filterParts.join("  |  "),
      exportedBy,
      kpis: [
        { label: "Total Order", value: meta?.totalCount ?? rows.length, numFmt: "#,##0" },
        { label: "Order Lunas", value: meta?.paidCount ?? paidRows.length, numFmt: "#,##0" },
        { label: "Menunggu Bayar", value: meta?.pendingCount ?? pendingRows.length, numFmt: "#,##0" },
        { label: "Meja Lunas", value: paidDesks, numFmt: "#,##0" },
        { label: "Total Omzet Lunas", value: Number(paidRevenue || 0), numFmt: '"Rp "#,##0', accent: true },
      ],
      columns: [
        { key: "no", header: "No", width: 8, minWidth: 8, align: "center", value: (_, i) => i + 1 },
        { key: "booking_code", header: "Kode Booking", width: 17, align: "center", bold: true },
        {
          key: "created",
          header: "Waktu Transaksi",
          width: 21,
          align: "center",
          value: (t) =>
            t.created_at_formatted ||
            (t.created_at ? new Date(t.created_at).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" }) : "-"),
        },
        { key: "customer_name", header: "Nama Pelanggan", width: 22, value: (t) => t.customer_name || t.user_name || "Tamu" },
        {
          key: "contact",
          header: "No. HP / Email",
          width: 18,
          muted: true,
          numFmt: "@",
          value: (t) =>
            (t.customer_phone && t.customer_phone !== "-" ? t.customer_phone : t.customer_email || t.user_email) || "-",
        },
        { key: "venue_name", header: "Lokasi", width: 24, value: (t) => t.venue_name || t.cinema_name || "TitikFokus Hub" },
        { key: "room_name", header: "Lantai", width: 18, value: (t) => t.room_name || t.studio_name || "Lantai 1" },
        { key: "space_title", header: "Layanan", width: 24, bold: true, value: (t) => t.space_title || t.movie_title || "Coworking Hourly Booking" },
        {
          key: "showtime",
          header: "Jadwal Sewa",
          width: 22,
          align: "center",
          value: (t) => `${t.slot_date || t.show_date || t.transaction_date || "-"} ${t.start_time || ""}${t.end_time ? `–${t.end_time}` : ""}`.trim(),
        },
        {
          key: "seats",
          header: "Meja / Kursi",
          width: 16,
          align: "center",
          value: (t) => (Array.isArray(t.desks) ? t.desks.join(", ") : t.desks_booked || t.seats_booked || "-"),
        },
        { key: "total_tickets", header: "Jumlah Meja", width: 12, align: "center", numFmt: "#,##0", value: (t) => Number(t.total_desks ?? t.total_tickets ?? 0) },
        { key: "payment_method", header: "Metode Bayar", width: 22, align: "center", value: (t) => t.payment_method || "QRIS" },
        {
          key: "total_amount",
          header: "Total Bayar",
          width: 18,
          align: "right",
          bold: true,
          numFmt: '"Rp "#,##0',
          value: (t) => Number(t.total_amount ?? t.total_price ?? t.amount_paid ?? 0),
        },
        { key: "booking_status", header: "Status", width: 15, statusBadge: true, value: (t) => t.booking_status || t.status || "PAID" },
      ],
      rows,
      footerLabelSpan: 3,
      footerBuilder: ({ firstDataRowIdx, lastDataRowIdx, colLetterForKey }) => {
        const ticketCol = colLetterForKey("total_tickets");
        const amountCol = colLetterForKey("total_amount");
        return {
          __label: `TOTAL RINGKASAN (${rows.length} ORDER)`,
          total_tickets: { value: { formula: `SUM(${ticketCol}${firstDataRowIdx}:${ticketCol}${lastDataRowIdx})` }, numFmt: "#,##0" },
          total_amount: { value: { formula: `SUM(${amountCol}${firstDataRowIdx}:${amountCol}${lastDataRowIdx})` }, numFmt: '"Rp "#,##0', accent: true },
          booking_status: { value: `${paidRows.length} Lunas`, align: "center" },
        };
      },
    });
  } else if (type === "schedules" || type === "slots") {
    const { cinemaName = "Semua Lantai", date = "", exportedBy = "Admin" } = options;
    const uniqueSpaces = new Set(rows.map((s) => s.space_title || s.movie_title).filter(Boolean)).size;
    const uniqueFloors = new Set(rows.map((s) => `${s.venue_name || s.cinema_name || "Hub"}-${s.room_name || s.studio_name || "L1"}`)).size;
    const avgPrice =
      rows.length > 0
        ? Math.round(
            rows.reduce((sum, s) => sum + Number(s.price ?? s.effective_price ?? s.base_price ?? 0), 0) / rows.length
          )
        : 0;

    buildStyledSheet(wb, theme, {
      sheetName: "Sesi Waktu",
      reportTitle: "Jadwal Sesi Coworking",
      subtitle: "Daftar Sesi Waktu Aktif Sesuai Filter Lantai & Tanggal",
      filterSummary: `Tanggal: ${date || "Semua"}  |  Lantai: ${cinemaName}`,
      exportedBy,
      kpis: [
        { label: "Total Sesi", value: rows.length, numFmt: "#,##0" },
        { label: "Layanan Aktif", value: uniqueSpaces, numFmt: "#,##0" },
        { label: "Lantai Beroperasi", value: uniqueFloors, numFmt: "#,##0" },
        { label: "Rata-Rata Tarif", value: avgPrice, numFmt: '"Rp "#,##0', accent: true },
      ],
      columns: [
        { key: "no", header: "No", width: 8, minWidth: 8, align: "center", value: (_, i) => i + 1 },
        { key: "movie_title", header: "Layanan", width: 28, bold: true, value: (s) => s.space_title || s.movie_title || "Coworking Hourly" },
        { key: "cinema_name", header: "Lokasi", width: 24, value: (s) => s.venue_name || s.cinema_name || "TitikFokus Hub" },
        { key: "studio_name", header: "Lantai", width: 18, value: (s) => s.room_name || s.studio_name || "-" },
        { key: "show_date", header: "Tanggal", width: 14, align: "center", value: (s) => s.slot_date || s.show_date || "-" },
        { key: "start_time", header: "Mulai", width: 11, align: "center", value: (s) => String(s.start_time || s.show_time || "-").slice(0, 5) },
        { key: "end_time", header: "Selesai", width: 11, align: "center", value: (s) => String(s.end_time || "-").slice(0, 5) },
        {
          key: "price",
          header: "Tarif / Jam",
          width: 17,
          align: "right",
          bold: true,
          numFmt: '"Rp "#,##0',
          value: (s) => Number(s.price ?? s.effective_price ?? s.base_price ?? 0),
        },
        { key: "status", header: "Status", width: 14, statusBadge: true, value: (s) => s.status || "OPEN" },
      ],
      rows,
      footerLabelSpan: 2,
      footerBuilder: () => ({
        __label: `TOTAL ${rows.length} SESI WAKTU`,
        price: { value: avgPrice, numFmt: '"Avg Rp "#,##0', accent: true },
      }),
    });
  } else if (type === "movies" || type === "spaces") {
    const { statusFilter = "Semua Status", searchQuery = "", exportedBy = "Admin" } = options;
    const nowCount = rows.filter((m) => m.status === "NOW_SHOWING" || m.status === "ACTIVE").length;
    const advCount = rows.length - nowCount;
    const filterParts = [`Status: ${statusFilter}`, searchQuery ? `Cari: "${searchQuery}"` : null].filter(Boolean);

    buildStyledSheet(wb, theme, {
      sheetName: "Katalog Ruang",
      reportTitle: "Katalog Ruang & Layanan",
      subtitle: "Daftar Layanan Coworking & Tipe Meja Tersedia",
      filterSummary: filterParts.join("  |  "),
      exportedBy,
      kpis: [
        { label: "Total Layanan", value: rows.length, numFmt: "#,##0" },
        { label: "Aktif", value: nowCount, numFmt: "#,##0" },
        { label: "Lainnya", value: advCount, numFmt: "#,##0", accent: true },
      ],
      columns: [
        { key: "no", header: "No", width: 8, minWidth: 8, align: "center", value: (_, i) => i + 1 },
        { key: "title", header: "Nama Layanan", width: 32, bold: true },
        { key: "genre", header: "Kategori", width: 22, value: (m) => m.category || m.genre || "-" },
        { key: "duration_minutes", header: "Durasi (Menit)", width: 16, align: "center", numFmt: '#,##0" m"', value: (m) => Number(m.duration_minutes || m.duration || 60) },
        { key: "age_rating", header: "Kapasitas", width: 14, align: "center", value: (m) => m.capacity_label || m.age_rating || "-" },
        { key: "badge_format", header: "Tipe", width: 14, align: "center", value: (m) => m.badge_format || m.format || "-" },
        { key: "schedule_count", header: "Jumlah Sesi", width: 14, align: "center", numFmt: "#,##0", value: (m) => Number(m.schedule_count || 0) },
        { key: "status", header: "Status", width: 18, statusBadge: true, value: (m) => m.status || "NOW_SHOWING" },
      ],
      rows,
      footerLabelSpan: 2,
      footerBuilder: ({ firstDataRowIdx, lastDataRowIdx, colLetterForKey }) => {
        const schedCol = colLetterForKey("schedule_count");
        return {
          __label: `TOTAL ${rows.length} LAYANAN`,
          schedule_count: { value: { formula: `SUM(${schedCol}${firstDataRowIdx}:${schedCol}${lastDataRowIdx})` }, numFmt: "#,##0", accent: true },
        };
      },
    });
  } else if (type === "cinemas" || type === "venue" || type === "rooms") {
    const { studios = [], exportedBy = "Admin" } = options;
    const totalFloors =
      studios.length > 0
        ? studios.length
        : rows.reduce((sum, c) => sum + Number(c.studio_count || c.studios?.length || 0), 0);

    buildStyledSheet(wb, theme, {
      sheetName: "Lokasi Hub",
      reportTitle: "Profil Lokasi Coworking",
      subtitle: "Informasi Lokasi Operasional & Alamat TitikFokus Hub",
      filterSummary: `Lokasi Aktif (${rows.length})`,
      exportedBy,
      kpis: [
        { label: "Total Lokasi", value: rows.length, numFmt: "#,##0" },
        { label: "Total Kota", value: new Set(rows.map((c) => c.city).filter(Boolean)).size, numFmt: "#,##0" },
        { label: "Total Lantai", value: totalFloors, numFmt: "#,##0", accent: true },
      ],
      columns: [
        { key: "no", header: "No", width: 8, minWidth: 8, align: "center", value: (_, i) => i + 1 },
        { key: "name", header: "Nama Lokasi", width: 28, bold: true },
        { key: "city", header: "Kota", width: 18, align: "center" },
        { key: "address", header: "Alamat Lengkap", width: 44, maxWidth: 52, wrap: true },
        {
          key: "studio_count",
          header: "Jumlah Lantai",
          width: 16,
          align: "center",
          numFmt: "#,##0",
          value: (c) =>
            studios.length > 0
              ? studios.filter((s) => Number(s.cinema_id || s.venue_id) === Number(c.id)).length
              : Number(c.studio_count || c.studios?.length || 0),
        },
      ],
      rows,
      footerLabelSpan: 2,
      footerBuilder: ({ firstDataRowIdx, lastDataRowIdx, colLetterForKey }) => {
        const stCol = colLetterForKey("studio_count");
        return {
          __label: `TOTAL ${rows.length} LOKASI`,
          studio_count: { value: { formula: `SUM(${stCol}${firstDataRowIdx}:${stCol}${lastDataRowIdx})` }, numFmt: "#,##0", accent: true },
        };
      },
    });

    if (studios.length > 0) {
      const venueNameMap = new Map(rows.map((c) => [Number(c.id), c.name]));
      buildStyledSheet(wb, theme, {
        sheetName: "Daftar Lantai & Zona",
        reportTitle: "Daftar Lantai & Tarif Dasar",
        subtitle: "Rincian Kapasitas Meja, Tipe Zona, dan Tarif Per Jam",
        filterSummary: `Seluruh Lantai Terdaftar (${studios.length} Lantai)`,
        exportedBy,
        kpis: [
          { label: "Total Lantai", value: studios.length, numFmt: "#,##0" },
          {
            label: "Total Kapasitas Meja",
            value: studios.reduce((sum, s) => sum + Number(s.total_capacity || 0), 0),
            numFmt: "#,##0",
            accent: true,
          },
        ],
        columns: [
          { key: "no", header: "No", width: 8, minWidth: 8, align: "center", value: (_, i) => i + 1 },
          { key: "cinema", header: "Lokasi", width: 28, value: (s) => s.venue_name || s.cinema_name || venueNameMap.get(Number(s.cinema_id || s.venue_id)) || "TitikFokus Hub" },
          { key: "name", header: "Nama Lantai", width: 22, bold: true },
          { key: "studio_type", header: "Tipe Zona", width: 15, align: "center", value: (s) => s.room_type || s.studio_type || "FLOOR" },
          { key: "total_capacity", header: "Kapasitas Meja", width: 16, align: "center", numFmt: "#,##0", value: (s) => Number(s.total_capacity || 0) },
          { key: "weekday_price", header: "Tarif Dasar", width: 17, align: "right", numFmt: '"Rp "#,##0', value: (s) => Number(s.weekday_price || 5000) },
          { key: "weekend_surcharge", header: "Biaya Tambahan", width: 19, align: "right", numFmt: '"Rp "#,##0', value: (s) => Number(s.weekend_surcharge || 0) },
        ],
        rows: studios,
        footerLabelSpan: 2,
        footerBuilder: ({ firstDataRowIdx, lastDataRowIdx, colLetterForKey }) => {
          const capCol = colLetterForKey("total_capacity");
          return {
            __label: `TOTAL ${studios.length} LANTAI`,
            total_capacity: { value: { formula: `SUM(${capCol}${firstDataRowIdx}:${capCol}${lastDataRowIdx})` }, numFmt: "#,##0", accent: true },
          };
        },
      });
    }
  } else if (type === "users") {
    const { roleFilterLabel = "Semua Role", exportedBy = "Admin" } = options;
    const staffCount = rows.filter((u) => u.role !== "USER").length;
    const memberCount = rows.filter((u) => u.role === "USER").length;

    buildStyledSheet(wb, theme, {
      sheetName: "Pengguna & Staf",
      reportTitle: "Direktori Pengguna & Staf Operasional",
      subtitle: "Daftar Akun Admin, Kasir, dan Member TitikFokus",
      filterSummary: `Role: ${roleFilterLabel}`,
      exportedBy,
      kpis: [
        { label: "Total Akun", value: rows.length, numFmt: "#,##0" },
        { label: "Staf Operasional", value: staffCount, numFmt: "#,##0", accent: true },
        { label: "Member Terdaftar", value: memberCount, numFmt: "#,##0" },
      ],
      columns: [
        { key: "no", header: "No", width: 8, minWidth: 8, align: "center", value: (_, i) => i + 1 },
        { key: "name", header: "Nama Lengkap", width: 26, bold: true },
        { key: "email", header: "Email", width: 28 },
        { key: "phone_number", header: "No. Telepon", width: 17, align: "center", numFmt: "@" },
        { key: "role", header: "Role Akun", width: 17, statusBadge: true, value: (u) => u.role || "USER" },
        {
          key: "cinema_name",
          header: "Penugasan",
          width: 28,
          value: (u) => (u.role === "ADMIN" ? "TitikFokus Hub (Admin)" : u.role === "KASIR" ? "Kasir Operasional" : "Member"),
        },
        {
          key: "created_at",
          header: "Terdaftar Sejak",
          width: 17,
          align: "center",
          value: (u) => (u.created_at ? new Date(u.created_at).toLocaleDateString("id-ID") : "-"),
        },
      ],
      rows,
    });
  } else if (type === "scan_logs") {
    const { cinemaName = "TitikFokus Hub", exportedBy = "Kasir" } = options;

    buildStyledSheet(wb, theme, {
      sheetName: "Log Check-In",
      reportTitle: "Log Validasi & Check-In Reservasi",
      subtitle: "Catatan Verifikasi QR Reservasi Meja oleh Kasir / Admin",
      filterSummary: `Lokasi: ${cinemaName}`,
      exportedBy,
      kpis: [{ label: "Total Log Check-In", value: rows.length, numFmt: "#,##0", accent: true }],
      columns: [
        { key: "no", header: "No", width: 8, minWidth: 8, align: "center", value: (_, i) => i + 1 },
        { key: "booking_code", header: "Kode Booking", width: 17, align: "center", bold: true },
        { key: "customer_name", header: "Pelanggan", width: 22 },
        { key: "movie_title", header: "Layanan", width: 26, bold: true, value: (l) => l.space_title || l.movie_title || "Coworking Hourly Booking" },
        { key: "cinema_name", header: "Lokasi", width: 24, value: (l) => l.venue_name || l.cinema_name || cinemaName },
        { key: "studio_name", header: "Lantai", width: 18, value: (l) => l.room_name || l.studio_name || "Lantai 1" },
        { key: "seats", header: "Meja / Kursi", width: 16, align: "center", value: (l) => l.desks || l.seats || "-" },
        { key: "status", header: "Status", width: 24, statusBadge: true },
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
  } else if (type === "audit_logs") {
    const { actionFilter = "Semua Aksi", searchQuery = "", exportedBy = "Admin" } = options;
    const insertCount = rows.filter((l) => String(l.action_type || "").toUpperCase() === "INSERT").length;
    const updateCount = rows.filter((l) => String(l.action_type || "").toUpperCase() === "UPDATE").length;
    const deleteCount = rows.filter((l) => String(l.action_type || "").toUpperCase().includes("DELETE")).length;
    const filterParts = [`Aksi: ${actionFilter}`, searchQuery ? `Cari: "${searchQuery}"` : null].filter(Boolean);

    buildStyledSheet(wb, theme, {
      sheetName: "Audit Log",
      reportTitle: "Audit Log Aktivitas Sistem",
      subtitle: "Rekam Jejak Perubahan Data, Pengguna, Jadwal, dan Check-In Sistem",
      filterSummary: filterParts.join("  |  "),
      exportedBy,
      kpis: [
        { label: "Total Aktivitas", value: rows.length, numFmt: "#,##0" },
        { label: "INSERT (Tambah)", value: insertCount, numFmt: "#,##0" },
        { label: "UPDATE (Ubah)", value: updateCount, numFmt: "#,##0" },
        { label: "DELETE (Hapus)", value: deleteCount, numFmt: "#,##0", accent: true },
      ],
      columns: [
        { key: "no", header: "No", width: 8, minWidth: 8, align: "center", value: (_, i) => i + 1 },
        { key: "table_name", header: "Tabel / Modul", width: 22, bold: true },
        { key: "record_id", header: "ID Record", width: 14, align: "center", value: (l) => (l.record_id != null ? `#${l.record_id}` : "-") },
        { key: "action_type", header: "Aksi", width: 20, statusBadge: true, value: (l) => l.action_type || "-" },
        { key: "changed_by", header: "Oleh Operator", width: 26, value: (l) => l.changed_by || "System" },
        {
          key: "created_at",
          header: "Waktu Kejadian (WIB)",
          width: 24,
          align: "center",
          value: (l) => {
            if (!l.created_at) return "-";
            const parsed = new Date(l.created_at);
            return Number.isNaN(parsed.getTime())
              ? String(l.created_at)
              : parsed.toLocaleString("id-ID", { timeZone: "Asia/Jakarta" });
          },
        },
      ],
      rows,
    });
  }

  return wb.xlsx.writeBuffer();
}
