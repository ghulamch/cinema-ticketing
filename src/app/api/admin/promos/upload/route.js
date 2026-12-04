import { NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";

export async function POST(request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");
    if (!file || typeof file === "string") {
      return NextResponse.json({ success: false, error: "File gambar tidak ditemukan." }, { status: 400 });
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    const ext = path.extname(file.name || ".jpg") || ".jpg";
    const fileName = `promo-${Date.now()}${ext}`;
    const dirPath = path.join(process.cwd(), "public", "promos");
    await fs.mkdir(dirPath, { recursive: true });
    await fs.writeFile(path.join(dirPath, fileName), buffer);

    return NextResponse.json({ success: true, url: `/promos/${fileName}` });
  } catch (error) {
    console.error("Upload promo image error:", error);
    return NextResponse.json({ success: false, error: "Gagal mengunggah gambar." }, { status: 500 });
  }
}
