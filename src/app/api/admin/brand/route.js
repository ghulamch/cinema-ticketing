import { NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";
import { requireStaff } from "@/lib/session";

const BRAND_PATH = path.join(process.cwd(), "src", "config", "brand.json");
const ALLOWED_KEYS = [
  "brandName",
  "brandPrefix",
  "brandAccent",
  "brandShort",
  "snackBrand",
  "myAccountLabel",
  "taglineId",
  "taglineEn",
  "footerTaglineId",
  "footerTaglineEn",
  "footerHotlineLabel",
  "footerHotline",
  "footerEmail",
  "footerCopyright",
  "accentColor",
  "primaryTeal",
];

export async function GET(request) {
  const { error } = await requireStaff(request, ["ADMIN"]);
  if (error) return error;
  try {
    const raw = await fs.readFile(BRAND_PATH, "utf-8");
    return NextResponse.json({ success: true, brand: JSON.parse(raw) });
  } catch (err) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function PUT(request) {
  const { error } = await requireStaff(request, ["ADMIN"]);
  if (error) return error;
  try {
    const body = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ success: false, error: "Payload tidak valid." }, { status: 400 });
    }
    const raw = await fs.readFile(BRAND_PATH, "utf-8");
    const current = JSON.parse(raw);
    const sanitized = {};
    for (const key of ALLOWED_KEYS) {
      if (typeof body[key] === "string") {
        const val = body[key].trim().slice(0, 120);
        if ((key === "accentColor" || key === "primaryTeal") && !/^#[0-9a-fA-F]{6}$/.test(val)) {
          continue;
        }
        sanitized[key] = val;
      }
    }
    const updated = { ...current, ...sanitized };
    await fs.writeFile(BRAND_PATH, JSON.stringify(updated, null, 2) + "\n", "utf-8");
    return NextResponse.json({ success: true, brand: updated });
  } catch (err) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
