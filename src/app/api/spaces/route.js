import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { initDatabase } from "@/lib/init-db";
import { slugifyTitle } from "@/lib/slug";
import { computeEffectiveTicketPrice, getPricingSettings } from "@/lib/pricing-db";
import { extractYoutubeId } from "@/lib/youtube";
import { BRAND } from "@/lib/brand";

function parseAmenities(raw) {
  if (Array.isArray(raw)) return raw;
  try {
    const parsed = JSON.parse(raw || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const rawSection = (searchParams.get("section") || "").trim().toLowerCase();
    const section = rawSection === "active" || rawSection === "upcoming" ? rawSection : "";
    const parsedLimit = Number.parseInt(searchParams.get("limit") || "0", 10);
    const limit = parsedLimit > 0 ? Math.min(parsedLimit, 100) : 0;
    const offset = Math.max(0, Number.parseInt(searchParams.get("offset") || "0", 10) || 0);

    try {
      await initDatabase();
    } catch {
      // Continue if already set up
    }

    const upcomingStatuses = ["COMING_SOON", "ADVANCE", "UPCOMING"];
    let whereClause = "";
    const spaceParams = [];
    if (section === "upcoming") {
      whereClause = "WHERE status = ANY($1::text[])";
      spaceParams.push(upcomingStatuses);
    } else if (section === "active") {
      whereClause = "WHERE (status IS NULL OR NOT (status = ANY($1::text[])))";
      spaceParams.push(upcomingStatuses);
    }
    let limitSql = "";
    if (limit > 0) {
      const limitIdx = spaceParams.length + 1;
      const offsetIdx = spaceParams.length + 2;
      limitSql = ` LIMIT $${limitIdx} OFFSET $${offsetIdx}`;
      spaceParams.push(limit, offset);
    }

    const spacesRes = await query(
      `SELECT * FROM public.spaces ${whereClause} ORDER BY id ASC${limitSql}`,
      spaceParams
    );

    const spaceIds = spacesRes.rows.map((s) => s.id);
    const slotsRes =
      spaceIds.length > 0
        ? await query(
            `SELECT ts.id, ts.space_id, TO_CHAR(ts.slot_date, 'YYYY-MM-DD') AS slot_date,
                    ts.start_time, ts.end_time, ts.base_price,
                    COALESCE(sp.base_price, ts.base_price, 35000) AS space_base_price,
                    COALESCE(rm.name, 'Open Zone') AS room_name, rm.room_type,
                    COALESCE(rm.weekday_price, 35000) AS weekday_price,
                    COALESCE(rm.weekday_surcharge, 0) AS weekday_surcharge,
                    COALESCE(rm.weekend_surcharge, 10000) AS weekend_surcharge,
                    COALESCE(rm.holiday_surcharge, 10000) AS holiday_surcharge
             FROM public.time_slots ts
             JOIN public.spaces sp ON ts.space_id = sp.id
             JOIN public.rooms rm ON ts.room_id = rm.id
             WHERE ts.status = 'OPEN'
               AND ts.space_id = ANY($1::int[])
             ORDER BY ts.slot_date ASC, ts.start_time ASC`,
            [spaceIds]
          )
        : { rows: [] };

    const venueRes =
      section === "upcoming"
        ? { rows: [] }
        : await query("SELECT id, name, city, address, open_hours, facilities FROM public.venues ORDER BY id ASC LIMIT 1");

    const pricingSettings = await getPricingSettings();
    const slotsBySpace = {};
    for (const st of slotsRes.rows) {
      if (!slotsBySpace[st.space_id]) slotsBySpace[st.space_id] = [];
      const effective = computeEffectiveTicketPrice({
        basePrice: st.space_base_price,
        studioWeekdayPrice: st.weekday_price,
        studioWeekdaySurcharge: st.weekday_surcharge,
        weekendSurcharge: st.weekend_surcharge,
        holidaySurcharge: st.holiday_surcharge,
        showDate: st.slot_date,
        holidayDates: pricingSettings.holidayDates,
        weekendDays: pricingSettings.weekendDays,
      });
      slotsBySpace[st.space_id].push({
        id: String(st.id),
        date: st.slot_date,
        time: String(st.start_time).slice(0, 5),
        endTime: String(st.end_time || "").slice(0, 5),
        room: st.room_name,
        price: effective.price,
        priceType: effective.priceType,
        surcharge: effective.surcharge,
      });
    }

    const availableSpaces = [];
    const comingSoonSpaces = [];

    for (const sp of spacesRes.rows) {
      const hours = Math.floor((sp.duration_minutes || 120) / 60);
      const mins = (sp.duration_minutes || 120) % 60;
      const durationFormatted = mins > 0 ? `${hours}j ${mins}m` : `${hours} Jam`;
      const isUpcoming = upcomingStatuses.includes(String(sp.status || "").toUpperCase());

      const formatted = {
        id: String(sp.id),
        slug: slugifyTitle(sp.title),
        rank: isUpcoming ? comingSoonSpaces.length + 1 : availableSpaces.length + 1,
        title: sp.title,
        uppercaseTitle: sp.title.toUpperCase(),
        imageSrc: sp.image_src || "/poster-hunger-games.jpg",
        category: sp.category,
        duration: `${sp.duration_minutes || 120} Menit`,
        durationFormatted,
        capacityLabel: sp.capacity_label || "1 Orang",
        bookingMode: sp.booking_mode || "HYBRID",
        amenities: parseAmenities(sp.amenities),
        basePrice: Number(sp.base_price || 35000),
        date: sp.available_date
          ? `Tersedia ${new Date(sp.available_date).toLocaleDateString("id-ID", { day: "numeric", month: "short" })}`
          : "Segera Hadir",
        description: sp.description || "",
        tourId: extractYoutubeId(sp.tour_url) || "xRj_aW03kKk",
        badgeFormat: sp.badge_format || BRAND.brandName,
        timeSlots: slotsBySpace[sp.id] || [],
      };

      if (isUpcoming) {
        comingSoonSpaces.push(formatted);
      } else {
        availableSpaces.push(formatted);
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        availableSpaces,
        comingSoonSpaces,
        venue: venueRes.rows[0] || null,
      },
    });
  } catch (error) {
    console.error("Spaces API error:", error.message);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
