import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/session";
import { buildExcelBuffer } from "@/lib/excel-workbook.server";

const ALLOWED_TYPES = new Set([
  "transactions",
  "schedules",
  "slots",
  "movies",
  "spaces",
  "cinemas",
  "venue",
  "rooms",
  "users",
  "scan_logs",
  "audit_logs",
]);

function safeDownloadFilename(rawName, fallback) {
  const clean = String(rawName || fallback)
    .replace(/[^\w.\- ]+/g, "_")
    .replace(/\.(xls|xlsx)$/i, "");
  return `${clean}.xlsx`;
}

export async function POST(request) {
  try {
    const auth = await requireStaff(request, [
      "ADMIN",
      "OFFICER",
      "KASIR",
    ]);
    if (auth.error) return auth.error;

    const body = await request.json();
    const { type, rows = [], options = {} } = body || {};

    if (!ALLOWED_TYPES.has(type)) {
      return NextResponse.json({ success: false, error: "Jenis ekspor tidak valid." }, { status: 400 });
    }
    if (!Array.isArray(rows) || rows.length === 0) {
      return NextResponse.json({ success: false, error: "Tidak ada data untuk diekspor." }, { status: 400 });
    }

    const buffer = await buildExcelBuffer(type, rows, {
      ...options,
      exportedBy: options.exportedBy || auth.user?.fullName || auth.user?.name || "Admin",
    });

    const filename = safeDownloadFilename(options.filename, `Export_${type}`);

    return new NextResponse(Buffer.from(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("POST /api/admin/export-excel error:", error);
    return NextResponse.json(
      { success: false, error: "Gagal membuat file Excel: " + error.message },
      { status: 500 }
    );
  }
}
