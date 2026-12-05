import { NextResponse } from "next/server";
import { initDatabase } from "@/lib/init-db";
import { requireStaff } from "@/lib/session";

export async function GET(request) {
  try {
    if (process.env.NODE_ENV === "production") {
      const { error } = await requireStaff(request, ["ADMIN"]);
      if (error) return error;
    }
    const result = await initDatabase();
    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    console.error("Init DB API error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Gagal menginisialisasi database." },
      { status: 500 }
    );
  }
}
