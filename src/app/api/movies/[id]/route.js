import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { initDatabase } from "@/lib/init-db";
import { slugifyTitle } from "@/lib/slug";
import { computeEffectiveTicketPrice, getPricingSettings } from "@/lib/pricing-db";
import { extractYoutubeId } from "@/lib/youtube";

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

    const [cinemasRes, schedulesRes, pricingSettings] = await Promise.all([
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
           COALESCE(st.weekday_price, 35000) AS weekday_price,
           COALESCE(st.weekday_surcharge, 0) AS weekday_surcharge,
           COALESCE(st.weekend_surcharge, 10000) AS weekend_surcharge,
           COALESCE(st.holiday_surcharge, 10000) AS holiday_surcharge,
           COALESCE(st.vip_surcharge, 15000) AS vip_surcharge,
           COALESCE(st.sweetbox_surcharge, 20000) AS sweetbox_surcharge,
           c.name AS cinema_name,
           c.city AS cinema_city
         FROM schedules s
         JOIN studios st ON s.studio_id = st.id
         JOIN cinemas c ON st.cinema_id = c.id
         WHERE s.movie_id = $1
         ORDER BY s.show_date ASC, s.start_time ASC`,
        [movie.id]
      ),
      getPricingSettings(),
    ]);

    const enrichedSchedules = schedulesRes.rows.map((sc) => {
      const effective = computeEffectiveTicketPrice({
        basePrice: movie.base_price ?? sc.base_price,
        studioWeekdayPrice: sc.weekday_price,
        studioWeekdaySurcharge: sc.weekday_surcharge,
        weekendSurcharge: sc.weekend_surcharge,
        holidaySurcharge: sc.holiday_surcharge,
        showDate: sc.show_date,
        holidayDates: pricingSettings.holidayDates,
        weekendDays: pricingSettings.weekendDays,
      });
      return {
        ...sc,
        base_price: effective.price,
        weekday_base_price: Number(movie.base_price ?? sc.base_price ?? sc.weekday_price ?? 35000) + Number(sc.weekday_surcharge || 0),
        price_type: effective.priceType,
        surcharge: effective.surcharge,
      };
    });

    return NextResponse.json({
      success: true,
      movie: {
        ...movie,
        trailer_id: extractYoutubeId(movie.trailer_id) || movie.trailer_id || null,
        release_date_str: movie.release_date
          ? new Date(movie.release_date).toISOString().split("T")[0]
          : null,
      },
      cinemas: cinemasRes.rows,
      schedules: enrichedSchedules,
      serviceFeePerTicket: pricingSettings.serviceFeePerTicket,
    });
  } catch (error) {
    console.error("GET /api/movies/[id] error:", error);
    return NextResponse.json(
      { success: false, error: "Gagal memuat detail film: " + error.message },
      { status: 500 }
    );
  }
}
