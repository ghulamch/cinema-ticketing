import { NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import { requireStaff } from "@/lib/session";
import { isCdnConfigured, uploadBufferToCdn } from "@/lib/cdn.server";

const MAX_BYTES = 3 * 1024 * 1024;

function detectImageExt(buf) {
  if (buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return ".png";
  }
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return ".jpg";
  }
  if (
    buf.length >= 12 &&
    buf.toString("ascii", 0, 4) === "RIFF" &&
    buf.toString("ascii", 8, 12) === "WEBP"
  ) {
    return ".webp";
  }
  return null;
}

export async function POST(request) {
  const { error } = await requireStaff(request, ["ADMIN"]);
  if (error) return error;

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    if (!file || typeof file === "string") {
      return NextResponse.json({ success: false, error: "File gambar tidak ditemukan." }, { status: 400 });
    }
    if (typeof file.size === "number" && file.size > MAX_BYTES) {
      return NextResponse.json({ success: false, error: "Ukuran gambar maksimal 3 MB." }, { status: 400 });
    }

    const bytes = await file.arrayBuffer();
    if (bytes.byteLength > MAX_BYTES) {
      return NextResponse.json({ success: false, error: "Ukuran gambar maksimal 3 MB." }, { status: 400 });
    }
    const buffer = Buffer.from(bytes);
    const ext = detectImageExt(buffer);
    if (!ext) {
      return NextResponse.json(
        { success: false, error: "Format gambar tidak didukung. Gunakan PNG, JPG, atau WebP." },
        { status: 400 }
      );
    }

    const fileName = `promo-${Date.now()}-${crypto.randomUUID().slice(0, 8)}${ext}`;
    const mimeMap = { ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp" };

    if (isCdnConfigured()) {
      const uploaded = await uploadBufferToCdn(buffer, {
        filename: fileName,
        mimeType: mimeMap[ext] || "image/webp",
        originalName: file.name || fileName,
      });
      return NextResponse.json({ success: true, url: uploaded.url, provider: "cdn" });
    }

    const dirPath = path.join(process.cwd(), "public", "promos");
    await fs.mkdir(dirPath, { recursive: true });
    await fs.writeFile(path.join(dirPath, fileName), buffer);

    return NextResponse.json({ success: true, url: `/promos/${fileName}`, provider: "local" });
  } catch (err) {
    console.error("Upload promo image error:", err);
    return NextResponse.json({ success: false, error: "Gagal mengunggah gambar." }, { status: 500 });
  }
}
