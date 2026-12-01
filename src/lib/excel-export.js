/**
 * Utility to export cinema data to Excel XML (.xls) Spreadsheet format.
 * Generates genuine Microsoft Excel XML Spreadsheet 2003 files with styles,
 * colored headers, number/currency formats, and summaries.
 * Works 100% client-side without third-party dependencies.
 */

function escapeXml(unsafe) {
  if (unsafe === undefined || unsafe === null) return "";
  return String(unsafe)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function downloadExcelBlob(xmlString, filename) {
  const blob = new Blob([xmlString], { type: "application/vnd.ms-excel;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".xls") ? filename : `${filename}.xls`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return true;
}

// Common Excel XML Styles matching Retro Marigold & Obsidian theme
const COMMON_EXCEL_STYLES = `
  <Style ss:ID="Default" ss:Name="Normal">
   <Alignment ss:Vertical="Center"/>
   <Borders/>
   <Font ss:FontName="Calibri" ss:Size="11" ss:Color="#18181B"/>
   <Interior/>
   <NumberFormat/>
   <Protection/>
  </Style>
  <Style ss:ID="TitleHeader">
   <Alignment ss:Horizontal="Left" ss:Vertical="Center"/>
   <Font ss:FontName="Calibri" ss:Size="16" ss:Bold="1" ss:Color="#D97706"/>
  </Style>
  <Style ss:ID="SubTitle">
   <Alignment ss:Horizontal="Left" ss:Vertical="Center"/>
   <Font ss:FontName="Calibri" ss:Size="10" ss:Color="#71717A"/>
  </Style>
  <Style ss:ID="TableHead">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center" ss:WrapText="1"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="2" ss:Color="#D97706"/>
    <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E4E4E7"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E4E4E7"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E4E4E7"/>
   </Borders>
   <Font ss:FontName="Calibri" ss:Size="11" ss:Bold="1" ss:Color="#FFFFFF"/>
   <Interior ss:Color="#18181B" ss:Pattern="Solid"/>
  </Style>
  <Style ss:ID="CellText">
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E4E4E7"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E4E4E7"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E4E4E7"/>
   </Borders>
   <Font ss:FontName="Calibri" ss:Size="10" ss:Color="#18181B"/>
  </Style>
  <Style ss:ID="CellBold">
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E4E4E7"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E4E4E7"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E4E4E7"/>
   </Borders>
   <Font ss:FontName="Calibri" ss:Size="10" ss:Bold="1" ss:Color="#18181B"/>
  </Style>
  <Style ss:ID="CellCenter">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E4E4E7"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E4E4E7"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E4E4E7"/>
   </Borders>
   <Font ss:FontName="Calibri" ss:Size="10" ss:Color="#18181B"/>
  </Style>
  <Style ss:ID="CellDate">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E4E4E7"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E4E4E7"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E4E4E7"/>
   </Borders>
   <Font ss:FontName="Calibri" ss:Size="10" ss:Color="#52525B"/>
  </Style>
  <Style ss:ID="CellCurrency">
   <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E4E4E7"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E4E4E7"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E4E4E7"/>
   </Borders>
   <Font ss:FontName="Calibri" ss:Size="10" ss:Bold="1" ss:Color="#18181B"/>
   <NumberFormat ss:Format="&quot;Rp &quot;#,##0"/>
  </Style>
  <Style ss:ID="CellStatus_PAID">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
   <Borders><Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E4E4E7"/></Borders>
   <Font ss:FontName="Calibri" ss:Size="10" ss:Bold="1" ss:Color="#15803D"/>
   <Interior ss:Color="#DCFCE7" ss:Pattern="Solid"/>
  </Style>
  <Style ss:ID="CellStatus_PENDING">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
   <Borders><Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E4E4E7"/></Borders>
   <Font ss:FontName="Calibri" ss:Size="10" ss:Bold="1" ss:Color="#B45309"/>
   <Interior ss:Color="#FEF3C7" ss:Pattern="Solid"/>
  </Style>
  <Style ss:ID="CellStatus_CANCELLED">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
   <Borders><Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E4E4E7"/></Borders>
   <Font ss:FontName="Calibri" ss:Size="10" ss:Bold="1" ss:Color="#B91C1C"/>
   <Interior ss:Color="#FEE2E2" ss:Pattern="Solid"/>
  </Style>
  <Style ss:ID="CellBadgeActive">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
   <Borders><Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E4E4E7"/></Borders>
   <Font ss:FontName="Calibri" ss:Size="10" ss:Bold="1" ss:Color="#15803D"/>
   <Interior ss:Color="#DCFCE7" ss:Pattern="Solid"/>
  </Style>
  <Style ss:ID="CellBadgeAmber">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
   <Borders><Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E4E4E7"/></Borders>
   <Font ss:FontName="Calibri" ss:Size="10" ss:Bold="1" ss:Color="#92400E"/>
   <Interior ss:Color="#FEF3C7" ss:Pattern="Solid"/>
  </Style>
  <Style ss:ID="TotalRow">
   <Borders>
    <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="2" ss:Color="#18181B"/>
    <Border ss:Position="Bottom" ss:LineStyle="Double" ss:Weight="3" ss:Color="#18181B"/>
   </Borders>
   <Font ss:FontName="Calibri" ss:Size="11" ss:Bold="1" ss:Color="#18181B"/>
   <Interior ss:Color="#F4F4F5" ss:Pattern="Solid"/>
  </Style>
  <Style ss:ID="TotalCurrency">
   <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>
   <Borders>
    <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="2" ss:Color="#18181B"/>
    <Border ss:Position="Bottom" ss:LineStyle="Double" ss:Weight="3" ss:Color="#18181B"/>
   </Borders>
   <Font ss:FontName="Calibri" ss:Size="11" ss:Bold="1" ss:Color="#D97706"/>
   <Interior ss:Color="#F4F4F5" ss:Pattern="Solid"/>
   <NumberFormat ss:Format="&quot;Rp &quot;#,##0"/>
  </Style>
`;

/**
 * 1. EXPORT LAPORAN TRANSAKSI (Lengkap dengan Customer, Film, Bioskop, Kursi, & Rekap)
 */
export function exportTransactionsToExcel(transactions, { filename = "Laporan_Transaksi_Cinepolos.xls", cinemaName = "Semua Bioskop", dateRange = "" } = {}) {
  if (!transactions || transactions.length === 0) {
    alert("Tidak ada data transaksi untuk diekspor pada filter ini.");
    return false;
  }

  const rowsXml = transactions.map((t, idx) => {
    return `
      <Row ss:Height="22">
        <Cell ss:StyleID="CellCenter"><Data ss:Type="Number">${idx + 1}</Data></Cell>
        <Cell ss:StyleID="CellBold"><Data ss:Type="String">${escapeXml(t.booking_code)}</Data></Cell>
        <Cell ss:StyleID="CellDate"><Data ss:Type="String">${escapeXml(t.created_at_formatted || t.transaction_date)}</Data></Cell>
        <Cell ss:StyleID="CellDate"><Data ss:Type="String">${escapeXml(t.paid_at_formatted || (t.booking_status === "PAID" ? t.created_at_formatted : "-"))}</Data></Cell>
        <Cell ss:StyleID="CellBold"><Data ss:Type="String">${escapeXml(t.customer_name)}</Data></Cell>
        <Cell ss:StyleID="CellText"><Data ss:Type="String">${escapeXml(t.customer_email || "-")}</Data></Cell>
        <Cell ss:StyleID="CellText"><Data ss:Type="String">${escapeXml(t.customer_phone || "-")}</Data></Cell>
        <Cell ss:StyleID="CellText"><Data ss:Type="String">${escapeXml(t.cinema_name)}</Data></Cell>
        <Cell ss:StyleID="CellText"><Data ss:Type="String">${escapeXml(t.cinema_city || "-")}</Data></Cell>
        <Cell ss:StyleID="CellBold"><Data ss:Type="String">${escapeXml(t.movie_title)}</Data></Cell>
        <Cell ss:StyleID="CellText"><Data ss:Type="String">${escapeXml(t.movie_genre || "-")}</Data></Cell>
        <Cell ss:StyleID="CellText"><Data ss:Type="String">${escapeXml(t.studio_name)} (${escapeXml(t.studio_type)})</Data></Cell>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escapeXml(t.show_date)}</Data></Cell>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escapeXml(t.start_time)}${t.end_time ? ` - ${escapeXml(t.end_time)}` : ""} WIB</Data></Cell>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escapeXml(t.seats_booked)}</Data></Cell>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="Number">${Number(t.total_tickets || 1)}</Data></Cell>
        <Cell ss:StyleID="CellCurrency"><Data ss:Type="Number">${Number(t.base_price || 0)}</Data></Cell>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escapeXml(t.payment_method || "QRIS")}</Data></Cell>
        <Cell ss:StyleID="CellCurrency"><Data ss:Type="Number">${Number(t.total_amount || 0)}</Data></Cell>
        <Cell ss:StyleID="CellStatus_${t.booking_status}"><Data ss:Type="String">${escapeXml(t.booking_status === "PAID" ? "LUNAS (PAID)" : t.booking_status === "PENDING" ? "MENUNGGU" : "BATAL")}</Data></Cell>
      </Row>
    `;
  }).join("");

  const paidTransactions = transactions.filter(t => t.booking_status === "PAID");
  const totalRevenue = paidTransactions.reduce((sum, t) => sum + Number(t.total_amount || 0), 0);
  const totalTickets = paidTransactions.reduce((sum, t) => sum + Number(t.total_tickets || 1), 0);
  const avgOrderValue = paidTransactions.length > 0 ? Math.round(totalRevenue / paidTransactions.length) : 0;

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  ${COMMON_EXCEL_STYLES}
 </Styles>
 <Worksheet ss:Name="Laporan Transaksi">
  <Table ss:DefaultRowHeight="20">
   <Column ss:Width="35"/>
   <Column ss:Width="110"/>
   <Column ss:Width="135"/>
   <Column ss:Width="135"/>
   <Column ss:Width="140"/>
   <Column ss:Width="160"/>
   <Column ss:Width="120"/>
   <Column ss:Width="160"/>
   <Column ss:Width="100"/>
   <Column ss:Width="180"/>
   <Column ss:Width="130"/>
   <Column ss:Width="130"/>
   <Column ss:Width="90"/>
   <Column ss:Width="110"/>
   <Column ss:Width="100"/>
   <Column ss:Width="65"/>
   <Column ss:Width="95"/>
   <Column ss:Width="85"/>
   <Column ss:Width="115"/>
   <Column ss:Width="110"/>

   <Row ss:Height="28">
    <Cell ss:MergeAcross="19" ss:StyleID="TitleHeader">
     <Data ss:Type="String">LAPORAN DETAIL TRANSAKSI PENJUALAN TIKET — CINÉPOLOS</Data>
    </Cell>
   </Row>
   <Row ss:Height="18">
    <Cell ss:MergeAcross="19" ss:StyleID="SubTitle">
     <Data ss:Type="String">Cabang: ${escapeXml(cinemaName)} | Filter: ${escapeXml(dateRange || "Semua Waktu")} | Total Transaksi: ${transactions.length} | Lunas: ${paidTransactions.length} | Dicetak: ${new Date().toLocaleString("id-ID")}</Data>
    </Cell>
   </Row>
   <Row ss:Height="10"/>

   <Row ss:Height="26">
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">No</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Kode Booking</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Waktu Transaksi</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Waktu Pembayaran</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Nama Pelanggan</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Email</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">No. Telepon / WA</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Cabang Bioskop</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Kota</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Judul Film</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Genre</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Studio / Tipe</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Tgl Tayang</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Jam Tayang</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Kursi</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Tiket</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Harga/Tiket</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Metode</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Total Bayar</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Status</Data></Cell>
   </Row>

   ${rowsXml}

   <Row ss:Height="24">
    <Cell ss:MergeAcross="14" ss:StyleID="TotalRow"><Data ss:Type="String">TOTAL TRANSAKSI LUNAS (PAID)</Data></Cell>
    <Cell ss:StyleID="TotalRow"><Data ss:Type="Number">${totalTickets}</Data></Cell>
    <Cell ss:StyleID="TotalRow"><Data ss:Type="String"></Data></Cell>
    <Cell ss:StyleID="TotalRow"><Data ss:Type="String"></Data></Cell>
    <Cell ss:StyleID="TotalCurrency"><Data ss:Type="Number">${totalRevenue}</Data></Cell>
    <Cell ss:StyleID="TotalRow"><Data ss:Type="String">${paidTransactions.length} Pesanan (Avg Rp ${avgOrderValue.toLocaleString("id-ID")})</Data></Cell>
   </Row>
  </Table>
 </Worksheet>
</Workbook>`;

  return downloadExcelBlob(xml, filename);
}

/**
 * 2. EXPORT JADWAL PENAYANGAN (Schedules & Timetable)
 */
export function exportSchedulesToExcel(schedules, { filename = "Jadwal_Tayang_Cinepolos.xls", cinemaName = "Semua Bioskop", date = "" } = {}) {
  if (!schedules || schedules.length === 0) {
    alert("Tidak ada data jadwal tayang untuk diekspor.");
    return false;
  }

  const rowsXml = schedules.map((s, idx) => {
    return `
      <Row ss:Height="22">
        <Cell ss:StyleID="CellCenter"><Data ss:Type="Number">${idx + 1}</Data></Cell>
        <Cell ss:StyleID="CellText"><Data ss:Type="String">${escapeXml(s.cinema_name || cinemaName)}</Data></Cell>
        <Cell ss:StyleID="CellText"><Data ss:Type="String">${escapeXml(s.cinema_city || "-")}</Data></Cell>
        <Cell ss:StyleID="CellBold"><Data ss:Type="String">${escapeXml(s.studio_name)}</Data></Cell>
        <Cell ss:StyleID="CellText"><Data ss:Type="String">${escapeXml(s.studio_type || "Reguler")}</Data></Cell>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="Number">${Number(s.total_seats || s.capacity || 50)}</Data></Cell>
        <Cell ss:StyleID="CellBold"><Data ss:Type="String">${escapeXml(s.movie_title || s.title)}</Data></Cell>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escapeXml(s.age_rating || "13+")}</Data></Cell>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escapeXml(s.duration || "-")}</Data></Cell>
        <Cell ss:StyleID="CellDate"><Data ss:Type="String">${escapeXml(s.show_date || date)}</Data></Cell>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escapeXml(s.start_time)} WIB</Data></Cell>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escapeXml(s.end_time || "-")} WIB</Data></Cell>
        <Cell ss:StyleID="CellCurrency"><Data ss:Type="Number">${Number(s.price || s.base_price || 40000)}</Data></Cell>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="Number">${Number(s.booked_seats_count || 0)}</Data></Cell>
        <Cell ss:StyleID="CellBadgeActive"><Data ss:Type="String">AKTIF TAYANG</Data></Cell>
      </Row>
    `;
  }).join("");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  ${COMMON_EXCEL_STYLES}
 </Styles>
 <Worksheet ss:Name="Jadwal Penayangan">
  <Table ss:DefaultRowHeight="20">
   <Column ss:Width="35"/>
   <Column ss:Width="160"/>
   <Column ss:Width="100"/>
   <Column ss:Width="120"/>
   <Column ss:Width="110"/>
   <Column ss:Width="80"/>
   <Column ss:Width="200"/>
   <Column ss:Width="60"/>
   <Column ss:Width="80"/>
   <Column ss:Width="95"/>
   <Column ss:Width="85"/>
   <Column ss:Width="85"/>
   <Column ss:Width="100"/>
   <Column ss:Width="80"/>
   <Column ss:Width="110"/>

   <Row ss:Height="28">
    <Cell ss:MergeAcross="14" ss:StyleID="TitleHeader">
     <Data ss:Type="String">JADWAL TAYANG BIOSKOP (TIMETABLE) — CINÉPOLOS</Data>
    </Cell>
   </Row>
   <Row ss:Height="18">
    <Cell ss:MergeAcross="14" ss:StyleID="SubTitle">
     <Data ss:Type="String">Cabang: ${escapeXml(cinemaName)} | Tanggal: ${escapeXml(date || "Semua Tanggal")} | Total Sesi: ${schedules.length} | Dicetak: ${new Date().toLocaleString("id-ID")}</Data>
    </Cell>
   </Row>
   <Row ss:Height="10"/>

   <Row ss:Height="26">
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">No</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Cabang Bioskop</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Kota</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Studio</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Tipe Format</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Kapasitas</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Judul Film</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Rating</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Durasi</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Tgl Tayang</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Jam Mulai</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Jam Selesai</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Harga Tiket</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Terisi</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Status</Data></Cell>
   </Row>

   ${rowsXml}
  </Table>
 </Worksheet>
</Workbook>`;

  return downloadExcelBlob(xml, filename);
}

/**
 * 3. EXPORT MASTER KATALOG FILM (Movies Catalog)
 */
export function exportMoviesToExcel(movies, { filename = "Katalog_Film_Cinepolos.xls" } = {}) {
  if (!movies || movies.length === 0) {
    alert("Tidak ada data film untuk diekspor.");
    return false;
  }

  const rowsXml = movies.map((m, idx) => {
    return `
      <Row ss:Height="22">
        <Cell ss:StyleID="CellCenter"><Data ss:Type="Number">${idx + 1}</Data></Cell>
        <Cell ss:StyleID="CellBold"><Data ss:Type="String">${escapeXml(m.title)}</Data></Cell>
        <Cell ss:StyleID="CellText"><Data ss:Type="String">${escapeXml(m.subtitle || "-")}</Data></Cell>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escapeXml(m.duration || m.durationFormatted || "-")}</Data></Cell>
        <Cell ss:StyleID="CellText"><Data ss:Type="String">${escapeXml(m.genre || "-")}</Data></Cell>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escapeXml(m.ageRating || m.age_rating || "SU")}</Data></Cell>
        <Cell ss:StyleID="CellText"><Data ss:Type="String">${escapeXml(m.director || "-")}</Data></Cell>
        <Cell ss:StyleID="CellText"><Data ss:Type="String">${escapeXml(m.cast || "-")}</Data></Cell>
        <Cell ss:StyleID="CellBadgeAmber"><Data ss:Type="String">${escapeXml(m.badgeFormat || m.badge_format || "Studio Polos")}</Data></Cell>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="Number">${Number(m.total_schedules || m.schedules_count || 0)}</Data></Cell>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escapeXml(m.status || "SEDANG TAYANG")}</Data></Cell>
      </Row>
    `;
  }).join("");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  ${COMMON_EXCEL_STYLES}
 </Styles>
 <Worksheet ss:Name="Master Film">
  <Table ss:DefaultRowHeight="20">
   <Column ss:Width="35"/>
   <Column ss:Width="220"/>
   <Column ss:Width="160"/>
   <Column ss:Width="90"/>
   <Column ss:Width="160"/>
   <Column ss:Width="65"/>
   <Column ss:Width="140"/>
   <Column ss:Width="200"/>
   <Column ss:Width="130"/>
   <Column ss:Width="80"/>
   <Column ss:Width="110"/>

   <Row ss:Height="28">
    <Cell ss:MergeAcross="10" ss:StyleID="TitleHeader">
     <Data ss:Type="String">KATALOG MASTER FILM — CINÉPOLOS CINEMAS</Data>
    </Cell>
   </Row>
   <Row ss:Height="18">
    <Cell ss:MergeAcross="10" ss:StyleID="SubTitle">
     <Data ss:Type="String">Total Judul Film: ${movies.length} Judul | Dicetak pada: ${new Date().toLocaleString("id-ID")}</Data>
    </Cell>
   </Row>
   <Row ss:Height="10"/>

   <Row ss:Height="26">
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">No</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Judul Film</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Subtitle</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Durasi</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Genre</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Usia</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Sutradara</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Pemeran</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Format Khusus</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Jadwal Aktif</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Status</Data></Cell>
   </Row>

   ${rowsXml}
  </Table>
 </Worksheet>
</Workbook>`;

  return downloadExcelBlob(xml, filename);
}

/**
 * 4. EXPORT MASTER BIOSKOP & STUDIO (Cinemas & Studios Directory)
 */
export function exportCinemasToExcel(cinemas, { filename = "Master_Bioskop_Studio_Cinepolos.xls" } = {}) {
  if (!cinemas || cinemas.length === 0) {
    alert("Tidak ada data bioskop untuk diekspor.");
    return false;
  }

  const rows = [];
  let no = 1;

  cinemas.forEach((c) => {
    const studios = c.studios || [];
    if (studios.length === 0) {
      rows.push(`
        <Row ss:Height="22">
          <Cell ss:StyleID="CellCenter"><Data ss:Type="Number">${no++}</Data></Cell>
          <Cell ss:StyleID="CellBold"><Data ss:Type="String">${escapeXml(c.name)}</Data></Cell>
          <Cell ss:StyleID="CellText"><Data ss:Type="String">${escapeXml(c.city)}</Data></Cell>
          <Cell ss:StyleID="CellText"><Data ss:Type="String">${escapeXml(c.address || "-")}</Data></Cell>
          <Cell ss:StyleID="CellCenter"><Data ss:Type="Number">0</Data></Cell>
          <Cell ss:StyleID="CellText"><Data ss:Type="String">-</Data></Cell>
          <Cell ss:StyleID="CellText"><Data ss:Type="String">-</Data></Cell>
          <Cell ss:StyleID="CellCenter"><Data ss:Type="Number">0</Data></Cell>
        </Row>
      `);
    } else {
      studios.forEach((st, sIdx) => {
        rows.push(`
          <Row ss:Height="22">
            <Cell ss:StyleID="CellCenter"><Data ss:Type="Number">${no++}</Data></Cell>
            <Cell ss:StyleID="CellBold"><Data ss:Type="String">${escapeXml(c.name)}</Data></Cell>
            <Cell ss:StyleID="CellText"><Data ss:Type="String">${escapeXml(c.city)}</Data></Cell>
            <Cell ss:StyleID="CellText"><Data ss:Type="String">${escapeXml(c.address || "-")}</Data></Cell>
            <Cell ss:StyleID="CellCenter"><Data ss:Type="Number">${studios.length}</Data></Cell>
            <Cell ss:StyleID="CellBold"><Data ss:Type="String">${escapeXml(st.name)}</Data></Cell>
            <Cell ss:StyleID="CellBadgeAmber"><Data ss:Type="String">${escapeXml(st.studio_type || "Reguler")}</Data></Cell>
            <Cell ss:StyleID="CellCenter"><Data ss:Type="Number">${Number(st.seat_count || st.capacity || 50)}</Data></Cell>
          </Row>
        `);
      });
    }
  });

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  ${COMMON_EXCEL_STYLES}
 </Styles>
 <Worksheet ss:Name="Master Bioskop &amp; Studio">
  <Table ss:DefaultRowHeight="20">
   <Column ss:Width="35"/>
   <Column ss:Width="180"/>
   <Column ss:Width="110"/>
   <Column ss:Width="240"/>
   <Column ss:Width="80"/>
   <Column ss:Width="130"/>
   <Column ss:Width="120"/>
   <Column ss:Width="100"/>

   <Row ss:Height="28">
    <Cell ss:MergeAcross="7" ss:StyleID="TitleHeader">
     <Data ss:Type="String">DIREKTORI CABANG BIOSKOP &amp; AUDITORIUM STUDIO — CINÉPOLOS</Data>
    </Cell>
   </Row>
   <Row ss:Height="18">
    <Cell ss:MergeAcross="7" ss:StyleID="SubTitle">
     <Data ss:Type="String">Total Cabang: ${cinemas.length} Bioskop | Dicetak pada: ${new Date().toLocaleString("id-ID")}</Data>
    </Cell>
   </Row>
   <Row ss:Height="10"/>

   <Row ss:Height="26">
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">No</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Cabang Bioskop</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Kota / Wilayah</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Alamat Lokasi</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Total Studio</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Nama Studio</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Tipe Format</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Kapasitas Kursi</Data></Cell>
   </Row>

   ${rows.join("")}
  </Table>
 </Worksheet>
</Workbook>`;

  return downloadExcelBlob(xml, filename);
}

/**
 * 5. EXPORT DATA PENGGUNA & STAF (Users & Staff Directory)
 */
export function exportUsersToExcel(users, { filename = "Data_Pengguna_Cinepolos.xls" } = {}) {
  if (!users || users.length === 0) {
    alert("Tidak ada data pengguna untuk diekspor.");
    return false;
  }

  const rowsXml = users.map((u, idx) => {
    return `
      <Row ss:Height="22">
        <Cell ss:StyleID="CellCenter"><Data ss:Type="Number">${idx + 1}</Data></Cell>
        <Cell ss:StyleID="CellBold"><Data ss:Type="String">${escapeXml(u.name || u.full_name)}</Data></Cell>
        <Cell ss:StyleID="CellText"><Data ss:Type="String">${escapeXml(u.email)}</Data></Cell>
        <Cell ss:StyleID="CellText"><Data ss:Type="String">${escapeXml(u.phone_number || u.phone || "-")}</Data></Cell>
        <Cell ss:StyleID="CellBadgeAmber"><Data ss:Type="String">${escapeXml(u.role ? u.role.toUpperCase() : "CUSTOMER")}</Data></Cell>
        <Cell ss:StyleID="CellText"><Data ss:Type="String">${escapeXml(u.assigned_cinema_name || (u.cinema_id ? `Bioskop ID: ${u.cinema_id}` : "Semua Cabang (Global)"))}</Data></Cell>
        <Cell ss:StyleID="CellDate"><Data ss:Type="String">${escapeXml(u.created_at_formatted || u.created_at || "-")}</Data></Cell>
        <Cell ss:StyleID="CellBadgeActive"><Data ss:Type="String">AKTIF</Data></Cell>
      </Row>
    `;
  }).join("");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  ${COMMON_EXCEL_STYLES}
 </Styles>
 <Worksheet ss:Name="Data Pengguna">
  <Table ss:DefaultRowHeight="20">
   <Column ss:Width="35"/>
   <Column ss:Width="160"/>
   <Column ss:Width="180"/>
   <Column ss:Width="120"/>
   <Column ss:Width="110"/>
   <Column ss:Width="170"/>
   <Column ss:Width="120"/>
   <Column ss:Width="90"/>

   <Row ss:Height="28">
    <Cell ss:MergeAcross="7" ss:StyleID="TitleHeader">
     <Data ss:Type="String">DIREKTORI DATA PENGGUNA &amp; STAF OPERASIONAL — CINÉPOLOS</Data>
    </Cell>
   </Row>
   <Row ss:Height="18">
    <Cell ss:MergeAcross="7" ss:StyleID="SubTitle">
     <Data ss:Type="String">Total Akun: ${users.length} Akun | Dicetak pada: ${new Date().toLocaleString("id-ID")}</Data>
    </Cell>
   </Row>
   <Row ss:Height="10"/>

   <Row ss:Height="26">
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">No</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Nama Lengkap</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Email</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">No. Telepon / WA</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Role Akun</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Penugasan Cabang</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Terdaftar Sejak</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Status</Data></Cell>
   </Row>

   ${rowsXml}
  </Table>
 </Worksheet>
</Workbook>`;

  return downloadExcelBlob(xml, filename);
}

/**
 * 6. EXPORT RIWAYAT VALIDASI & GATE SCANNER (Ticket Check-in Logs)
 */
export function exportScanLogsToExcel(logs, { filename = "Log_Validasi_Tiket_Cinepolos.xls" } = {}) {
  if (!logs || logs.length === 0) {
    alert("Tidak ada data log validasi tiket untuk diekspor.");
    return false;
  }

  const rowsXml = logs.map((l, idx) => {
    return `
      <Row ss:Height="22">
        <Cell ss:StyleID="CellCenter"><Data ss:Type="Number">${idx + 1}</Data></Cell>
        <Cell ss:StyleID="CellDate"><Data ss:Type="String">${escapeXml(l.scanned_at || l.time || new Date().toLocaleString("id-ID"))}</Data></Cell>
        <Cell ss:StyleID="CellBold"><Data ss:Type="String">${escapeXml(l.booking_code || l.code)}</Data></Cell>
        <Cell ss:StyleID="CellBold"><Data ss:Type="String">${escapeXml(l.movie_title || l.movie)}</Data></Cell>
        <Cell ss:StyleID="CellText"><Data ss:Type="String">${escapeXml(l.cinema_name || "-")}</Data></Cell>
        <Cell ss:StyleID="CellText"><Data ss:Type="String">${escapeXml(l.studio_name || l.studio)}</Data></Cell>
        <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escapeXml(l.seats || l.seat)}</Data></Cell>
        <Cell ss:StyleID="CellText"><Data ss:Type="String">${escapeXml(l.customer_name || "-")}</Data></Cell>
        <Cell ss:StyleID="CellBadgeActive"><Data ss:Type="String">${escapeXml(l.status || "VALID / CHECK-IN")}</Data></Cell>
        <Cell ss:StyleID="CellText"><Data ss:Type="String">${escapeXml(l.scanned_by || "Petugas Gate")}</Data></Cell>
      </Row>
    `;
  }).join("");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  ${COMMON_EXCEL_STYLES}
 </Styles>
 <Worksheet ss:Name="Log Validasi Tiket">
  <Table ss:DefaultRowHeight="20">
   <Column ss:Width="35"/>
   <Column ss:Width="135"/>
   <Column ss:Width="110"/>
   <Column ss:Width="180"/>
   <Column ss:Width="150"/>
   <Column ss:Width="120"/>
   <Column ss:Width="80"/>
   <Column ss:Width="140"/>
   <Column ss:Width="120"/>
   <Column ss:Width="120"/>

   <Row ss:Height="28">
    <Cell ss:MergeAcross="9" ss:StyleID="TitleHeader">
     <Data ss:Type="String">LOG AUDIT VALIDASI &amp; CHECK-IN TIKET PINTU MASUK — CINÉPOLOS</Data>
    </Cell>
   </Row>
   <Row ss:Height="18">
    <Cell ss:MergeAcross="9" ss:StyleID="SubTitle">
     <Data ss:Type="String">Total Verifikasi: ${logs.length} Tiket | Dicetak pada: ${new Date().toLocaleString("id-ID")}</Data>
    </Cell>
   </Row>
   <Row ss:Height="10"/>

   <Row ss:Height="26">
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">No</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Waktu Validasi</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Kode Booking</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Judul Film</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Cabang Bioskop</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Studio</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Kursi</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Nama Penonton</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Status</Data></Cell>
    <Cell ss:StyleID="TableHead"><Data ss:Type="String">Petugas Scanner</Data></Cell>
   </Row>

   ${rowsXml}
  </Table>
 </Worksheet>
</Workbook>`;

  return downloadExcelBlob(xml, filename);
}
