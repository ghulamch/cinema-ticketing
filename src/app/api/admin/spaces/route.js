import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";
import { requireStaff } from "@/lib/session";
import { BRAND } from "@/lib/brand";
import { sanitizeSynopsisHtml } from "@/lib/sanitize-html";
import { deleteCdnMediaByUrl, isCdnConfigured, uploadBufferToCdn } from "@/lib/cdn.server";

const MAX_POSTER_BYTES = 3 * 1024 * 1024;
const SAFE_POSTER_URL_REGEX = /^(\/[a-zA-Z0-9._\-\/]+|https:\/\/.+)$/;

function extractYoutubeId(raw) {
  const val = String(raw || "").trim();
  if (!val) return null;
  if (/^[a-zA-Z0-9_-]{11}$/.test(val)) return val;
  try {
    const url = new URL(val.startsWith("http") ? val : `https://${val}`);
    if (url.hostname.includes("youtu.be")) {
      const id = url.pathname.replace(/^\/+/, "").split("/")[0];
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (url.hostname.includes("youtube.com")) {
      const v = url.searchParams.get("v");
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const parts = url.pathname.split("/").filter(Boolean);
      const embedIdx = parts.findIndex((p) => p === "embed" || p === "shorts" || p === "live");
      if (embedIdx !== -1 && parts[embedIdx + 1] && /^[a-zA-Z0-9_-]{11}$/.test(parts[embedIdx + 1])) {
        return parts[embedIdx + 1];
      }
    }
  } catch {
    // Ignore invalid URL
  }
  return val.slice(0, 50);
}

function detectImageExt(buffer) {
  if (buffer.length >= 8 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) return "png";
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "jpg";
  if (buffer.length >= 12 && buffer.slice(0, 4).toString("ascii") === "RIFF" && buffer.slice(8, 12).toString("ascii") === "WEBP") return "webp";
  return null;
}

async function resolvePosterSrc(posterSrc, posterDataUrl, title, fallback = "/poster-hotdesk.jpg") {
  const trimmedSrc = (posterSrc || "").trim();
  let finalPosterSrc = trimmedSrc && SAFE_POSTER_URL_REGEX.test(trimmedSrc) ? trimmedSrc : fallback;

  if (posterDataUrl && typeof posterDataUrl === "string" && posterDataUrl.startsWith("data:image/")) {
    const match = posterDataUrl.match(/^data:image\/(png|jpe?g|webp);base64,(.+)$/i);
    if (match) {
      const buffer = Buffer.from(match[2], "base64");
      if (buffer.length > MAX_POSTER_BYTES) {
        throw new Error("Ukuran file foto ruang melebihi batas maksimal 3 MB.");
      }
      const detectedExt = detectImageExt(buffer);
      if (!detectedExt) {
        throw new Error("Format foto harus PNG, JPG, atau WebP yang valid.");
      }
      const fileName = `space-${randomUUID()}.${detectedExt}`;
      const mimeMap = { png: "image/png", jpg: "image/jpeg", webp: "image/webp" };

      if (isCdnConfigured()) {
        const uploaded = await uploadBufferToCdn(buffer, {
          filename: fileName,
          mimeType: mimeMap[detectedExt] || "image/webp",
          originalName: title ? `${title}-space` : fileName,
        });
        finalPosterSrc = uploaded.url;
      } else {
        const postersDir = path.join(process.cwd(), "public", "posters");
        await mkdir(postersDir, { recursive: true });
        await writeFile(path.join(postersDir, fileName), buffer);
        finalPosterSrc = `/posters/${fileName}`;
      }
    }
  }

  return finalPosterSrc;
}

export async function POST(request) {
  try {
    const auth = await requireStaff(request, ["ADMIN"]);
    if (auth.error) return auth.error;

    const body = await request.json();
    const {
      title,
      category = "Hot Desk",
      durationMinutes = 120,
      capacityLabel = "1-2 Orang",
      bookingMode = "PER_DESK",
      amenities = "Wi-Fi 1Gbps, Power Outlet",
      status = "AVAILABLE",
      badgeFormat = `${BRAND.brandName} Space`,
      posterSrc = "/poster-hotdesk.jpg",
      posterDataUrl = "",
      description = "",
      trailerUrl = "",
      trailerId = "",
      wholeRoomPrice = 0,
    } = body;
    const operatorName = auth.user.name || "Administrator";

    if (!title || !category || !durationMinutes) {
      return NextResponse.json(
        { success: false, error: "Nama ruang/paket, kategori, dan durasi sesi wajib diisi." },
        { status: 400 }
      );
    }

    const normalizedMode = ["PER_DESK", "WHOLE_ROOM", "HYBRID"].includes(String(bookingMode).toUpperCase())
      ? String(bookingMode).toUpperCase()
      : "PER_DESK";
    const normalizedStatus = ["AVAILABLE", "COMING_SOON", "ARCHIVED"].includes(String(status).toUpperCase())
      ? String(status).toUpperCase()
      : "AVAILABLE";

    const finalPosterSrc = await resolvePosterSrc(posterSrc, posterDataUrl, title);
    const parsedTrailerId = extractYoutubeId(trailerUrl || trailerId);

    const insertRes = await query(
      `INSERT INTO public.spaces (
         title, category, duration_minutes, capacity_label, booking_mode, amenities,
         status, poster_src, badge_format, description, base_price, whole_room_price, trailer_id
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
       RETURNING *`,
      [
        title.trim(),
        category.trim(),
        Number(durationMinutes),
        String(capacityLabel || "1 Orang").trim(),
        normalizedMode,
        String(amenities || "Wi-Fi 1Gbps, Power Outlet").trim(),
        normalizedStatus,
        finalPosterSrc,
        badgeFormat,
        sanitizeSynopsisHtml(description),
        Number(body.basePrice || 45000),
        Number(wholeRoomPrice || 0),
        parsedTrailerId,
      ]
    );

    const createdSpace = insertRes.rows[0];

    await query(
      `INSERT INTO public.audit_logs (table_name, record_id, action_type, old_values, new_values, changed_by)
       VALUES ('spaces', $1, 'INSERT', '{}'::jsonb, $2::jsonb, $3)`,
      [createdSpace.id, JSON.stringify(createdSpace), operatorName]
    );

    return NextResponse.json({ success: true, space: createdSpace });
  } catch (error) {
    console.error("Add space error:", error);
    return NextResponse.json(
      { success: false, error: "Gagal menambahkan ruang kerja: " + error.message },
      { status: 500 }
    );
  }
}

export async function PUT(request) {
  try {
    const auth = await requireStaff(request, ["ADMIN"]);
    if (auth.error) return auth.error;

    const body = await request.json();
    const {
      id,
      title,
      category = "Hot Desk",
      durationMinutes = 120,
      capacityLabel = "1-2 Orang",
      bookingMode,
      amenities,
      status = "AVAILABLE",
      badgeFormat = `${BRAND.brandName} Space`,
      posterSrc = "",
      posterDataUrl = "",
      description = "",
      trailerUrl = "",
      trailerId = "",
      wholeRoomPrice,
    } = body;
    const operatorName = auth.user.name || "Administrator";

    const spaceId = Number(id);
    if (!spaceId || !title || !category || !durationMinutes) {
      return NextResponse.json(
        { success: false, error: "ID, nama ruang/paket, kategori, dan durasi sesi wajib diisi." },
        { status: 400 }
      );
    }

    const oldRes = await query("SELECT * FROM public.spaces WHERE id = $1", [spaceId]);
    if (oldRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: "Ruang kerja tidak ditemukan." }, { status: 404 });
    }
    const oldSpace = oldRes.rows[0];

    const finalPosterSrc = await resolvePosterSrc(
      posterSrc,
      posterDataUrl,
      title,
      oldSpace.poster_src || "/poster-hotdesk.jpg"
    );

    const parsedTrailerId =
      trailerUrl !== undefined || trailerId !== undefined
        ? extractYoutubeId(trailerUrl || trailerId)
        : oldSpace.trailer_id || null;

    const normalizedMode = ["PER_DESK", "WHOLE_ROOM", "HYBRID"].includes(String(bookingMode || oldSpace.booking_mode).toUpperCase())
      ? String(bookingMode || oldSpace.booking_mode).toUpperCase()
      : "PER_DESK";
    const normalizedStatus = ["AVAILABLE", "COMING_SOON", "ARCHIVED"].includes(String(status || oldSpace.status).toUpperCase())
      ? String(status || oldSpace.status).toUpperCase()
      : "AVAILABLE";

    const updateRes = await query(
      `UPDATE public.spaces
       SET title = $1,
           category = $2,
           duration_minutes = $3,
           capacity_label = $4,
           booking_mode = $5,
           amenities = $6,
           status = $7,
           poster_src = $8,
           badge_format = $9,
           description = $10,
           base_price = $11,
           whole_room_price = $12,
           trailer_id = $13
       WHERE id = $14
       RETURNING *`,
      [
        title.trim(),
        category.trim(),
        Number(durationMinutes),
        String(capacityLabel || oldSpace.capacity_label || "1 Orang").trim(),
        normalizedMode,
        String(amenities ?? oldSpace.amenities ?? "").trim(),
        normalizedStatus,
        finalPosterSrc,
        badgeFormat || oldSpace.badge_format || `${BRAND.brandName} Space`,
        sanitizeSynopsisHtml(description),
        Number(body.basePrice ?? oldSpace.base_price ?? 45000),
        Number(wholeRoomPrice ?? oldSpace.whole_room_price ?? 0),
        parsedTrailerId,
        spaceId,
      ]
    );

    const updatedSpace = updateRes.rows[0];

    if (oldSpace.poster_src && finalPosterSrc !== oldSpace.poster_src) {
      deleteCdnMediaByUrl(oldSpace.poster_src).catch(() => {});
    }

    await query(
      `INSERT INTO public.audit_logs (table_name, record_id, action_type, old_values, new_values, changed_by)
       VALUES ('spaces', $1, 'UPDATE', $2::jsonb, $3::jsonb, $4)`,
      [spaceId, JSON.stringify(oldSpace), JSON.stringify(updatedSpace), operatorName]
    );

    return NextResponse.json({ success: true, space: updatedSpace });
  } catch (error) {
    console.error("Update space error:", error);
    return NextResponse.json(
      { success: false, error: "Gagal memperbarui ruang kerja: " + error.message },
      { status: 500 }
    );
  }
}

export async function DELETE(request) {
  try {
    const auth = await requireStaff(request, ["ADMIN"]);
    if (auth.error) return auth.error;

    const { searchParams } = new URL(request.url);
    const spaceId = Number(searchParams.get("id"));
    const operatorName = auth.user.name || "Administrator";

    if (!spaceId) {
      return NextResponse.json({ success: false, error: "ID ruang kerja wajib diisi." }, { status: 400 });
    }

    const slotRes = await query("SELECT COUNT(*)::int AS cnt FROM public.time_slots WHERE space_id = $1", [spaceId]);
    if (slotRes.rows[0].cnt > 0) {
      return NextResponse.json(
        {
          success: false,
          error: `Ruang kerja tidak bisa dihapus karena masih memiliki ${slotRes.rows[0].cnt} sesi waktu aktif.`,
        },
        { status: 400 }
      );
    }

    const delRes = await query("DELETE FROM public.spaces WHERE id = $1 RETURNING *", [spaceId]);
    if (delRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: "Ruang kerja tidak ditemukan." }, { status: 404 });
    }

    await query(
      `INSERT INTO public.audit_logs (table_name, record_id, action_type, old_values, new_values, changed_by)
       VALUES ('spaces', $1, 'DELETE', $2::jsonb, '{}'::jsonb, $3)`,
      [spaceId, JSON.stringify(delRes.rows[0]), operatorName]
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Delete space error:", error);
    return NextResponse.json(
      { success: false, error: "Gagal menghapus ruang kerja: " + error.message },
      { status: 500 }
    );
  }
}
