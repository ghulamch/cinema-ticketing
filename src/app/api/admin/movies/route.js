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

async function resolvePosterSrc(posterSrc, posterDataUrl, title, fallback = "/poster-hunger-games.jpg") {
  const trimmedSrc = (posterSrc || "").trim();
  let finalPosterSrc = trimmedSrc && SAFE_POSTER_URL_REGEX.test(trimmedSrc) ? trimmedSrc : fallback;

  if (posterDataUrl && typeof posterDataUrl === "string" && posterDataUrl.startsWith("data:image/")) {
    const match = posterDataUrl.match(/^data:image\/(png|jpe?g|webp);base64,(.+)$/i);
    if (match) {
      const buffer = Buffer.from(match[2], "base64");
      if (buffer.length > MAX_POSTER_BYTES) {
        throw new Error("Ukuran file poster melebihi batas maksimal 3 MB.");
      }
      const detectedExt = detectImageExt(buffer);
      if (!detectedExt) {
        throw new Error("Format poster harus PNG, JPG, atau WebP yang valid.");
      }
      const fileName = `poster-${randomUUID()}.${detectedExt}`;
      const mimeMap = { png: "image/png", jpg: "image/jpeg", webp: "image/webp" };

      if (isCdnConfigured()) {
        const uploaded = await uploadBufferToCdn(buffer, {
          filename: fileName,
          mimeType: mimeMap[detectedExt] || "image/webp",
          originalName: title ? `${title}-poster` : fileName,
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
      genre,
      durationMinutes,
      ageRating = "13+",
      releaseDate,
      status = "NOW_SHOWING",
      badgeFormat = `${BRAND.brandName} Regular`,
      posterSrc = "/poster-hunger-games.jpg",
      posterDataUrl = "",
      synopsis = "",
      trailerUrl = "",
      trailerId = "",
    } = body;
    const operatorName = auth.user.name || "Superadmin";

    if (!title || !genre || !durationMinutes || !releaseDate) {
      return NextResponse.json(
        { success: false, error: "Judul, genre, durasi, dan tanggal rilis wajib diisi." },
        { status: 400 }
      );
    }

    const finalPosterSrc = await resolvePosterSrc(posterSrc, posterDataUrl, title);
    const parsedTrailerId = extractYoutubeId(trailerUrl || trailerId);

    const insertRes = await query(
      `INSERT INTO movies (title, genre, duration_minutes, age_rating, release_date, status, poster_src, badge_format, synopsis, base_price, trailer_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING *`,
      [
        title.trim(),
        genre.trim(),
        Number(durationMinutes),
        ageRating,
        releaseDate,
        status,
        finalPosterSrc,
        badgeFormat,
        sanitizeSynopsisHtml(synopsis),
        Number(body.basePrice || 35000),
        parsedTrailerId,
      ]
    );

    const createdMovie = insertRes.rows[0];

    await query(
      `INSERT INTO audit_logs (table_name, record_id, action_type, old_values, new_values, changed_by)
       VALUES ('movies', $1, 'INSERT', '{}'::jsonb, $2::jsonb, $3)`,
      [createdMovie.id, JSON.stringify(createdMovie), operatorName]
    );

    return NextResponse.json({ success: true, movie: createdMovie });
  } catch (error) {
    console.error("Add movie error:", error);
    return NextResponse.json(
      { success: false, error: "Gagal menambahkan film: " + error.message },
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
      genre,
      durationMinutes,
      ageRating = "13+",
      releaseDate,
      status = "NOW_SHOWING",
      badgeFormat = `${BRAND.brandName} Regular`,
      posterSrc = "",
      posterDataUrl = "",
      synopsis = "",
      trailerUrl = "",
      trailerId = "",
    } = body;
    const operatorName = auth.user.name || "Superadmin";

    const movieId = Number(id);
    if (!movieId || !title || !genre || !durationMinutes || !releaseDate) {
      return NextResponse.json(
        { success: false, error: "ID, judul, genre, durasi, dan tanggal rilis wajib diisi." },
        { status: 400 }
      );
    }

    const oldRes = await query("SELECT * FROM movies WHERE id = $1", [movieId]);
    if (oldRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: "Film tidak ditemukan." }, { status: 404 });
    }
    const oldMovie = oldRes.rows[0];

    const finalPosterSrc = await resolvePosterSrc(
      posterSrc,
      posterDataUrl,
      title,
      oldMovie.poster_src || "/poster-hunger-games.jpg"
    );

    const parsedTrailerId =
      trailerUrl !== undefined || trailerId !== undefined
        ? extractYoutubeId(trailerUrl || trailerId)
        : oldMovie.trailer_id || null;

    const updateRes = await query(
      `UPDATE movies
       SET title = $1,
           genre = $2,
           duration_minutes = $3,
           age_rating = $4,
           release_date = $5,
           status = $6,
           poster_src = $7,
           badge_format = $8,
           synopsis = $9,
           base_price = $10,
           trailer_id = $11
       WHERE id = $12
       RETURNING *`,
      [
        title.trim(),
        genre.trim(),
        Number(durationMinutes),
        ageRating,
        releaseDate,
        status,
        finalPosterSrc,
        badgeFormat || oldMovie.badge_format || `${BRAND.brandName} Regular`,
        sanitizeSynopsisHtml(synopsis),
        Number(body.basePrice ?? oldMovie.base_price ?? 35000),
        parsedTrailerId,
        movieId,
      ]
    );

    const updatedMovie = updateRes.rows[0];

    if (oldMovie.poster_src && finalPosterSrc !== oldMovie.poster_src) {
      deleteCdnMediaByUrl(oldMovie.poster_src).catch(() => {});
    }

    await query(
      `INSERT INTO audit_logs (table_name, record_id, action_type, old_values, new_values, changed_by)
       VALUES ('movies', $1, 'UPDATE', $2::jsonb, $3::jsonb, $4)`,
      [movieId, JSON.stringify(oldMovie), JSON.stringify(updatedMovie), operatorName]
    );

    return NextResponse.json({ success: true, movie: updatedMovie });
  } catch (error) {
    console.error("Update movie error:", error);
    return NextResponse.json(
      { success: false, error: "Gagal memperbarui film: " + error.message },
      { status: 500 }
    );
  }
}

export async function DELETE(request) {
  try {
    const auth = await requireStaff(request, ["ADMIN"]);
    if (auth.error) return auth.error;

    const { searchParams } = new URL(request.url);
    const movieId = Number(searchParams.get("id"));
    const operatorName = auth.user.name || "Superadmin";

    if (!movieId) {
      return NextResponse.json({ success: false, error: "ID film wajib diisi." }, { status: 400 });
    }

    const schedRes = await query("SELECT COUNT(*)::int AS cnt FROM schedules WHERE movie_id = $1", [movieId]);
    if (schedRes.rows[0].cnt > 0) {
      return NextResponse.json(
        {
          success: false,
          error: `Film tidak bisa dihapus karena masih memiliki ${schedRes.rows[0].cnt} jadwal tayang.`,
        },
        { status: 400 }
      );
    }

    const delRes = await query("DELETE FROM movies WHERE id = $1 RETURNING *", [movieId]);
    if (delRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: "Film tidak ditemukan." }, { status: 404 });
    }

    await query(
      `INSERT INTO audit_logs (table_name, record_id, action_type, old_values, new_values, changed_by)
       VALUES ('movies', $1, 'DELETE', $2::jsonb, '{}'::jsonb, $3)`,
      [movieId, JSON.stringify(delRes.rows[0]), operatorName]
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Delete movie error:", error);
    return NextResponse.json(
      { success: false, error: "Gagal menghapus film: " + error.message },
      { status: 500 }
    );
  }
}
