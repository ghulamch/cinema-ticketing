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

    let space = null;
    if (isNumeric) {
      const res = await query("SELECT * FROM public.spaces WHERE id = $1 LIMIT 1", [Number(rawId)]);
      space = res.rows[0] || null;
    } else {
      const allRes = await query("SELECT * FROM public.spaces ORDER BY id ASC");
      const targetSlug = rawId.toLowerCase();
      space =
        allRes.rows.find((s) => slugifyTitle(s.title) === targetSlug) ||
        (rawId.startsWith("ruang-")
          ? allRes.rows.find((s) => s.id === Number(rawId.replace("ruang-", "")))
          : null) ||
        null;
    }

    if (!space) {
      return NextResponse.json({ success: false, error: "Ruangan atau paket tidak ditemukan." }, { status: 404 });
    }

    const [venueRes, slotsRes, pricingSettings] = await Promise.all([
      query("SELECT id, name, city, address, open_hours, facilities FROM public.venues ORDER BY id ASC LIMIT 1"),
      query(
        `SELECT
           ts.id,
           ts.space_id,
           ts.room_id,
           TO_CHAR(ts.slot_date, 'YYYY-MM-DD') AS slot_date,
           ts.start_time,
           ts.end_time,
           ts.base_price,
           ts.status,
           rm.name AS room_name,
           rm.room_type,
           rm.total_capacity,
           rm.venue_id,
           COALESCE(rm.weekday_price, 35000) AS weekday_price,
           COALESCE(rm.weekday_surcharge, 0) AS weekday_surcharge,
           COALESCE(rm.weekend_surcharge, 10000) AS weekend_surcharge,
           COALESCE(rm.holiday_surcharge, 10000) AS holiday_surcharge,
           COALESCE(rm.vip_surcharge, 15000) AS vip_surcharge,
           COALESCE(rm.sweetbox_surcharge, 20000) AS sweetbox_surcharge,
           v.name AS venue_name,
           v.city AS venue_city,
           v.address AS venue_address,
           COALESCE(
             (SELECT COUNT(*)::int FROM public.booking_desks bd
              JOIN public.bookings b ON bd.booking_id = b.id
              WHERE bd.slot_id = ts.id AND b.status NOT IN ('CANCELLED', 'EXPIRED', 'FAILED')),
             0
           ) AS booked_count
         FROM public.time_slots ts
         JOIN public.rooms rm ON ts.room_id = rm.id
         JOIN public.venues v ON rm.venue_id = v.id
         WHERE ts.space_id = $1
         ORDER BY ts.slot_date ASC, ts.start_time ASC`,
        [space.id]
      ),
      getPricingSettings(),
    ]);

    const enrichedSlots = slotsRes.rows.map((sc) => {
      const effective = computeEffectiveTicketPrice({
        basePrice: space.base_price ?? sc.base_price,
        studioWeekdayPrice: sc.weekday_price,
        studioWeekdaySurcharge: sc.weekday_surcharge,
        weekendSurcharge: sc.weekend_surcharge,
        holidaySurcharge: sc.holiday_surcharge,
        showDate: sc.slot_date,
        holidayDates: pricingSettings.holidayDates,
        weekendDays: pricingSettings.weekendDays,
      });
      const remaining = Math.max(0, Number(sc.total_capacity || 0) - Number(sc.booked_count || 0));
      return {
        ...sc,
        base_price: effective.price,
        weekday_base_price:
          Number(space.base_price ?? sc.base_price ?? sc.weekday_price ?? 35000) +
          Number(sc.weekday_surcharge || 0),
        price_type: effective.priceType,
        surcharge: effective.surcharge,
        available_desks: remaining,
      };
    });

    let amenities = [];
    try {
      amenities = JSON.parse(space.amenities || "[]");
    } catch {
      amenities = [];
    }

    return NextResponse.json({
      success: true,
      space: {
        ...space,
        amenities: Array.isArray(amenities) ? amenities : [],
        tour_url: extractYoutubeId(space.tour_url) || space.tour_url || null,
        available_date_str: space.available_date
          ? new Date(space.available_date).toISOString().split("T")[0]
          : null,
      },
      venue: venueRes.rows[0] || null,
      timeSlots: enrichedSlots,
    });
  } catch (error) {
    console.error("GET /api/spaces/[id] error:", error);
    return NextResponse.json({ success: false, error: "Gagal memuat detail ruangan." }, { status: 500 });
  }
}
