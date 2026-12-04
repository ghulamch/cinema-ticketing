import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { mkdir, writeFile } from "fs/promises";
import path from "path";

async function resolvePosterSrc(posterSrc, posterDataUrl, title, fallback = "/poster-hunger-games.jpg") {
  let finalPosterSrc = (posterSrc || "").trim() || fallback;

  if (posterDataUrl && typeof posterDataUrl === "string" && posterDataUrl.startsWith("data:image/")) {
    const match = posterDataUrl.match(/^data:image\/(png|jpe?g|webp);base64,(.+)$/i);
    if (match) {
      const ext = match[1].toLowerCase() === "jpeg" ? "jpg" : match[1].toLowerCase();
      const buffer = Buffer.from(match[2], "base64");
      const safeSlug =
        (title || "movie")
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "")
          .slice(0, 32) || "movie";
      const fileName = `poster-${safeSlug}-${Date.now()}.${ext}`;
      const postersDir = path.join(process.cwd(), "public", "posters");
      await mkdir(postersDir, { recursive: true });
      await writeFile(path.join(postersDir, fileName), buffer);
      finalPosterSrc = `/posters/${fileName}`;
    }
  }

  return finalPosterSrc;
}

export async function POST(request) {
  try {
    const body = await request.json();
    const {
      title,
      genre,
      durationMinutes,
      ageRating = "13+",
      releaseDate,
      status = "NOW_SHOWING",
      badgeFormat = "Cinépolos Regular",
      posterSrc = "/poster-hunger-games.jpg",
      posterDataUrl = "",
      synopsis = "",
      operatorName = "Superadmin",
    } = body;

    if (!title || !genre || !durationMinutes || !releaseDate) {
      return NextResponse.json(
        { success: false, error: "Judul, genre, durasi, dan tanggal rilis wajib diisi." },
        { status: 400 }
      );
    }

    const finalPosterSrc = await resolvePosterSrc(posterSrc, posterDataUrl, title);

    const insertRes = await query(
      `INSERT INTO movies (title, genre, duration_minutes, age_rating, release_date, status, poster_src, badge_format, synopsis, base_price)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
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
        synopsis.trim(),
        Number(body.basePrice || 35000),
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
    const body = await request.json();
    const {
      id,
      title,
      genre,
      durationMinutes,
      ageRating = "13+",
      releaseDate,
      status = "NOW_SHOWING",
      badgeFormat = "Cinépolos Regular",
      posterSrc = "",
      posterDataUrl = "",
      synopsis = "",
      operatorName = "Superadmin",
    } = body;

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
           base_price = $10
       WHERE id = $11
       RETURNING *`,
      [
        title.trim(),
        genre.trim(),
        Number(durationMinutes),
        ageRating,
        releaseDate,
        status,
        finalPosterSrc,
        badgeFormat || oldMovie.badge_format || "Cinépolos Regular",
        synopsis.trim(),
        Number(body.basePrice ?? oldMovie.base_price ?? 35000),
        movieId,
      ]
    );

    const updatedMovie = updateRes.rows[0];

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
    const { searchParams } = new URL(request.url);
    const movieId = Number(searchParams.get("id"));
    const operatorName = searchParams.get("operatorName") || "Superadmin";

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
