import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { initDatabase } from "@/lib/init-db";
import { slugifyTitle } from "@/lib/slug";
import { computeEffectiveTicketPrice, getPricingSettings } from "@/lib/pricing-db";
import { extractYoutubeId } from "@/lib/youtube";
import { BRAND } from "@/lib/brand";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const rawCity = (searchParams.get("city") || "").trim().toUpperCase();
    const cityFilter = rawCity && rawCity !== "ALL" ? rawCity : "";

    try {
      await initDatabase();
    } catch {
      // Continue if already set up
    }

    // Run sequentially to reuse a single warm connection instead of opening 4 parallel TLS handshakes
    const moviesRes = await query("SELECT * FROM movies ORDER BY release_date DESC NULLS LAST, id DESC");
    const schedulesRes = await query(
      `SELECT s.id, s.movie_id, s.show_date, s.start_time, s.base_price,
              COALESCE(m.base_price, s.base_price, 35000) AS movie_base_price,
              COALESCE(st.name, 'Studio Regular') AS studio_name, st.studio_type,
              COALESCE(st.weekday_price, 35000) AS weekday_price,
              COALESCE(st.weekday_surcharge, 0) AS weekday_surcharge,
              COALESCE(st.weekend_surcharge, 10000) AS weekend_surcharge,
              COALESCE(st.holiday_surcharge, 10000) AS holiday_surcharge,
              UPPER(TRIM(c.city)) AS cinema_city,
              c.name AS cinema_name
       FROM schedules s
       JOIN movies m ON s.movie_id = m.id
       JOIN studios st ON s.studio_id = st.id
       JOIN cinemas c ON st.cinema_id = c.id
       WHERE s.status = 'OPEN'
         AND ($1::text = '' OR UPPER(TRIM(c.city)) = $1)
       ORDER BY s.show_date ASC, s.start_time ASC`,
      [cityFilter]
    );
    const citiesRes = await query(
      "SELECT DISTINCT UPPER(TRIM(city)) AS city FROM cinemas WHERE city IS NOT NULL AND TRIM(city) <> '' ORDER BY city ASC"
    );
    const pricingSettings = await getPricingSettings();

    const showtimesByMovie = {};
    for (const st of schedulesRes.rows) {
      if (!showtimesByMovie[st.movie_id]) {
        showtimesByMovie[st.movie_id] = [];
      }
      const timeStr = String(st.start_time).slice(0, 5);
      const effective = computeEffectiveTicketPrice({
        basePrice: st.movie_base_price,
        studioWeekdayPrice: st.weekday_price,
        studioWeekdaySurcharge: st.weekday_surcharge,
        weekendSurcharge: st.weekend_surcharge,
        holidaySurcharge: st.holiday_surcharge,
        showDate: st.show_date,
        holidayDates: pricingSettings.holidayDates,
        weekendDays: pricingSettings.weekendDays,
      });
      showtimesByMovie[st.movie_id].push({
        id: String(st.id),
        time: timeStr,
        studio: st.studio_name,
        price: effective.price,
        priceType: effective.priceType,
        surcharge: effective.surcharge,
      });
    }

    const nowPlaying = [];
    const advanceSales = [];

    for (const m of moviesRes.rows) {
      const movieShowtimes = showtimesByMovie[m.id] || [];
      if (cityFilter && movieShowtimes.length === 0) {
        continue;
      }

      const hours = Math.floor(m.duration_minutes / 60);
      const mins = m.duration_minutes % 60;
      const durationFormatted = `${hours}h ${mins}m`;

      const isAdvance = m.status === "ADVANCE" || m.status === "ADVANCE_TICKET" || m.status === "UPCOMING";
      const formatted = {
        id: String(m.id),
        slug: slugifyTitle(m.title),
        rank: isAdvance ? advanceSales.length + 1 : nowPlaying.length + 1,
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
        director: m.director || BRAND.brandName,
        trailerId: extractYoutubeId(m.trailer_id) || "xRj_aW03kKk",
        badgeFormat: m.badge_format || BRAND.brandName,
        showtimes: showtimesByMovie[m.id] || [],
      };

      if (isAdvance) {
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
