import { NextResponse } from "next/server";
import { query } from "@/lib/db";

export async function GET() {
  try {
    const res = await query("SELECT id, name, city, address FROM cinemas ORDER BY name ASC");
    return NextResponse.json({ success: true, cinemas: res.rows });
  } catch (error) {
    console.error("GET /api/cinemas error:", error);
    return NextResponse.json({ success: false, error: "Gagal memuat daftar bioskop." }, { status: 500 });
  }
}
