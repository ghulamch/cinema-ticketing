import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { ensurePricingSchema, getPricingSettings } from "@/lib/pricing-db";
import { requireStaff } from "@/lib/session";

export async function GET(request) {
  try {
    const { user: sessionUser, error } = await requireStaff(request, [
      "ADMIN",
      "PETUGAS_BIOSKOP",
      "OFFICER",
    ]);
    if (error) return error;

    await ensurePricingSchema();
    const { searchParams } = new URL(request.url);
    const reqCinemaId = searchParams.get("cinemaId");
    const cinemaId =
      sessionUser.role === "ADMIN" ? reqCinemaId : String(sessionUser.cinemaId || 0);

    const settings = await getPricingSettings();
    const studiosRes = await query(
      `SELECT st.id, st.name, st.studio_type, st.cinema_id, c.name AS cinema_name, c.city,
              COALESCE(st.weekday_surcharge, 0) AS weekday_surcharge,
              COALESCE(st.weekend_surcharge, 10000) AS weekend_surcharge,
              COALESCE(st.holiday_surcharge, 10000) AS holiday_surcharge,
              COALESCE(st.vip_surcharge, 15000) AS vip_surcharge,
              COALESCE(st.sweetbox_surcharge, 20000) AS sweetbox_surcharge
       FROM studios st
       LEFT JOIN cinemas c ON st.cinema_id = c.id
       ${cinemaId && cinemaId !== "ALL" ? "WHERE st.cinema_id = $1" : ""}
       ORDER BY c.name ASC, st.name ASC`,
      cinemaId && cinemaId !== "ALL" ? [Number(cinemaId)] : []
    );

    return NextResponse.json({
      success: true,
      settings,
      studios: studiosRes.rows,
    });
  } catch (error) {
    console.error("GET /api/admin/pricing error:", error);
    return NextResponse.json({ success: false, error: "Gagal memuat pengaturan harga." }, { status: 500 });
  }
}

export async function PUT(request) {
  try {
    const { user: sessionUser, error } = await requireStaff(request, [
      "ADMIN",
      "PETUGAS_BIOSKOP",
      "OFFICER",
    ]);
    if (error) return error;

    await ensurePricingSchema();
    const body = await request.json();

    if (body.type === "GLOBAL") {
      if (sessionUser.role !== "ADMIN") {
        return NextResponse.json(
          { success: false, error: "Hanya Admin Master yang dapat mengubah biaya layanan & hari libur nasional." },
          { status: 403 }
        );
      }
      const fee = Math.max(0, Number(body.serviceFeePerTicket ?? 4000));
      const holidayDates = JSON.stringify(Array.isArray(body.holidayDates) ? body.holidayDates : []);
      const weekendDays = JSON.stringify(Array.isArray(body.weekendDays) ? body.weekendDays : [0, 6]);

      await query(
        `UPDATE pricing_settings
         SET service_fee_per_ticket = $1,
             holiday_dates = $2,
             weekend_days = $3,
             updated_at = NOW()
         WHERE id = (SELECT id FROM pricing_settings ORDER BY id ASC LIMIT 1)`,
        [fee, holidayDates, weekendDays]
      );
      return NextResponse.json({ success: true });
    }

    if (body.type === "STUDIO") {
      const studioId = Number(body.studioId);
      if (!studioId) {
        return NextResponse.json({ success: false, error: "ID studio tidak valid." }, { status: 400 });
      }
      if (sessionUser.role !== "ADMIN") {
        const stRes = await query("SELECT cinema_id FROM studios WHERE id = $1 LIMIT 1", [studioId]);
        if (stRes.rows.length === 0 || Number(stRes.rows[0].cinema_id) !== Number(sessionUser.cinemaId)) {
          return NextResponse.json({ success: false, error: "Akses ditolak untuk studio cabang lain." }, { status: 403 });
        }
      }
      await query(
        `UPDATE studios
         SET weekday_surcharge = $1,
             weekend_surcharge = $2,
             holiday_surcharge = $3,
             vip_surcharge = $4,
             sweetbox_surcharge = $5
         WHERE id = $6`,
        [
          Math.max(0, Number(body.weekdaySurcharge ?? 0)),
          Math.max(0, Number(body.weekendSurcharge ?? 10000)),
          Math.max(0, Number(body.holidaySurcharge ?? 10000)),
          Math.max(0, Number(body.vipSurcharge ?? 15000)),
          Math.max(0, Number(body.sweetboxSurcharge ?? 20000)),
          studioId,
        ]
      );
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ success: false, error: "Tipe pembaruan tidak valid." }, { status: 400 });
  } catch (error) {
    console.error("PUT /api/admin/pricing error:", error);
    return NextResponse.json({ success: false, error: "Gagal menyimpan pengaturan harga." }, { status: 500 });
  }
}
