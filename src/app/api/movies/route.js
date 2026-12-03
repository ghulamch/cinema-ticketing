import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { initDatabase } from "@/lib/init-db";
import { slugifyTitle } from "@/lib/slug";

export async function GET() {
  try {
    try {
      await initDatabase();
    } catch {
      // Continue if already set up
    }

    const [moviesRes, schedulesRes, citiesRes] = await Promise.all([
      query("SELECT * FROM movies ORDER BY id ASC"),
      query(`
        SELECT s.id, s.movie_id, s.start_time, s.base_price, COALESCE(st.name, 'Studio Polos') as studio_name, st.studio_type
        FROM schedules s
        LEFT JOIN studios st ON s.studio_id = st.id
        ORDER BY s.start_time ASC
      `),
      query("SELECT DISTINCT UPPER(TRIM(city)) AS city FROM cinemas WHERE city IS NOT NULL AND TRIM(city) <> '' ORDER BY city ASC"),
    ]);

    const showtimesByMovie = {};
    for (const st of schedulesRes.rows) {
      if (!showtimesByMovie[st.movie_id]) {
        showtimesByMovie[st.movie_id] = [];
      }
      const timeStr = String(st.start_time).slice(0, 5);
      showtimesByMovie[st.movie_id].push({
        id: String(st.id),
        time: timeStr,
        studio: st.studio_name,
        price: Number(st.base_price),
      });
    }

    const nowPlaying = [];
    const advanceSales = [];

    for (const m of moviesRes.rows) {
      const hours = Math.floor(m.duration_minutes / 60);
      const mins = m.duration_minutes % 60;
      const durationFormatted = `${hours}h ${mins}m`;

      const formatted = {
        id: String(m.id),
        slug: slugifyTitle(m.title),
        rank: m.id,
        title: m.title,
        uppercaseTitle: m.title.toUpperCase(),
        posterSrc: m.poster_src || "/poster-hunger-games.jpg",
        genre: m.genre,
        duration: `${m.duration_minutes} Menit`,
        durationFormatted,
        ageRating: m.age_rating,
        ratingColor: m.age_rating === "D17+" ? "bg-[#DC2626] text-white" : m.age_rating === "13+" ? "bg-amber-100 text-amber-900 border border-amber-300" : "bg-emerald-100 text-emerald-800",
        date: m.release_date ? `Tayang ${new Date(m.release_date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}` : "Tayang Segera",
        synopsis: m.synopsis || "",
        director: m.director || "Cinépolos",
        trailerId: m.trailer_id || "xRj_aW03kKk",
        badgeFormat: m.badge_format || "Cinépolos",
        showtimes: showtimesByMovie[m.id] || [],
      };

      if (m.status === "ADVANCE" || m.status === "ADVANCE_TICKET" || m.status === "UPCOMING") {
        advanceSales.push(formatted);
      } else {
        nowPlaying.push(formatted);
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        nowPlaying,
        advanceSales,
        cities: citiesRes.rows.map((r) => r.city),
      },
    });
  } catch (error) {
    console.error("Movies API error:", error.message);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}
