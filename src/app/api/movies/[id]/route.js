import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { initDatabase } from "@/lib/init-db";
import { slugifyTitle } from "@/lib/slug";

export async function GET(request, context) {
  try {
    try {
      await initDatabase();
    } catch {
      // Ignore if already initialized
    }

    const { id } = await context.params;
    const rawId = decodeURIComponent(String(id || "")).trim();
    const isNumeric = /^\d+$/.test(rawId);

    let movie = null;
    if (isNumeric) {
      const res = await query("SELECT * FROM movies WHERE id = $1 LIMIT 1", [Number(rawId)]);
      movie = res.rows[0] || null;
    } else {
      const allRes = await query("SELECT * FROM movies ORDER BY id ASC");
      const targetSlug = rawId.toLowerCase();
      movie =
        allRes.rows.find((m) => slugifyTitle(m.title) === targetSlug) ||
        (rawId.startsWith("film-")
          ? allRes.rows.find((m) => m.id === Number(rawId.replace("film-", "")))
          : null) ||
        null;
    }

    if (!movie) {
      return NextResponse.json({ success: false, error: "Film tidak ditemukan." }, { status: 404 });
    }

    const [cinemasRes, schedulesRes] = await Promise.all([
      query("SELECT id, name, city, address FROM cinemas ORDER BY id ASC"),
      query(
        `SELECT
           s.id,
           s.movie_id,
           s.studio_id,
           TO_CHAR(s.show_date, 'YYYY-MM-DD') AS show_date,
           s.start_time,
           s.end_time,
           s.base_price,
           s.status,
           st.name AS studio_name,
           st.studio_type,
           st.cinema_id,
           c.name AS cinema_name,
           c.city AS cinema_city
         FROM schedules s
         JOIN studios st ON s.studio_id = st.id
         JOIN cinemas c ON st.cinema_id = c.id
         WHERE s.movie_id = $1
         ORDER BY s.show_date ASC, s.start_time ASC`,
        [movie.id]
      ),
    ]);

    return NextResponse.json({
      success: true,
      movie: {
        ...movie,
        release_date_str: movie.release_date
          ? new Date(movie.release_date).toISOString().split("T")[0]
          : null,
      },
      cinemas: cinemasRes.rows,
      schedules: schedulesRes.rows,
    });
  } catch (error) {
    console.error("GET /api/movies/[id] error:", error);
    return NextResponse.json(
      { success: false, error: "Gagal memuat detail film: " + error.message },
      { status: 500 }
    );
  }
}
