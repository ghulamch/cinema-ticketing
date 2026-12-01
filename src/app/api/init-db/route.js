import { NextResponse } from "next/server";
import { initDatabase } from "@/lib/init-db";

export async function GET() {
  try {
    const res = await initDatabase();
    return NextResponse.json({ success: true, message: "Database initialized successfully", data: res });
  } catch (error) {
    console.error("Database initialization error:", error.message);
    return NextResponse.json(
      { success: false, error: "Database initialization failed: " + error.message },
      { status: 500 }
    );
  }
}
