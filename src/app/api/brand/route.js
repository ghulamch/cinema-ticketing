import { NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";
import defaultBrand from "@/config/brand.json";

const BRAND_PATH = path.join(process.cwd(), "src", "config", "brand.json");

export async function GET() {
  try {
    const raw = await fs.readFile(BRAND_PATH, "utf-8");
    return NextResponse.json({ success: true, brand: JSON.parse(raw) });
  } catch {
    return NextResponse.json({ success: true, brand: defaultBrand });
  }
}
