import { NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";

const BRAND_PATH = path.join(process.cwd(), "src", "config", "brand.json");

export async function GET() {
  try {
    const raw = await fs.readFile(BRAND_PATH, "utf-8");
    return NextResponse.json({ success: true, brand: JSON.parse(raw) });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PUT(request) {
  try {
    const body = await request.json();
    const raw = await fs.readFile(BRAND_PATH, "utf-8");
    const current = JSON.parse(raw);
    const updated = { ...current, ...body };
    await fs.writeFile(BRAND_PATH, JSON.stringify(updated, null, 2) + "\n", "utf-8");
    return NextResponse.json({ success: true, brand: updated });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
