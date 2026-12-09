import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { requireStaff } from "@/lib/session";

export async function GET(request) {
  try {
    const auth = await requireStaff(request);
    if (auth.error) return auth.error;

    const { searchParams } = new URL(request.url);
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");
    const status = searchParams.get("status");
    const floorId = searchParams.get("floorId");
    const search = searchParams.get("search");
    const exportMode = searchParams.get("export") === "1";
    const page = Math.max(1, Number(searchParams.get("page") || 1) || 1);
    const limit = exportMode
      ? 2000
      : Math.min(100, Math.max(1, Number(searchParams.get("limit") || 20) || 20));
    const offset = exportMode ? 0 : (page - 1) * limit;

    const conditions = [];
    const params = [];

    if (startDate) {
      params.push(`${startDate} 00:00:00`);
      conditions.push(`b.created_at >= $${params.length}::timestamp`);
    }

    if (endDate) {
      params.push(`${endDate} 23:59:59`);
      conditions.push(`b.created_at <= $${params.length}::timestamp`);
    }

    if (status && status !== "ALL") {
      params.push(status);
      conditions.push(`b.status = $${params.length}`);
    }

    if (floorId && floorId !== "ALL") {
      params.push(Number(floorId));
      const fIdx = params.length;
      conditions.push(`(
        COALESCE(b.floor_id, rm.id) = $${fIdx} OR EXISTS (
          SELECT 1 FROM public.booking_desks bd_f
          JOIN public.desks dk_f ON bd_f.desk_id = dk_f.id
          WHERE bd_f.booking_id = b.id AND dk_f.room_id = $${fIdx}
        )
      )`);
    }

    if (search && search.trim() !== "") {
      params.push(`%${search.trim().toLowerCase()}%`);
      const pIdx = params.length;
      conditions.push(`(
        LOWER(b.booking_code) LIKE $${pIdx} OR
        LOWER(u.name) LIKE $${pIdx} OR
        LOWER(u.phone_number) LIKE $${pIdx} OR
        LOWER(COALESCE(sp.title, fl.name, 'Booking Ruang')) LIKE $${pIdx}
      )`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const sql = `
      SELECT
        b.id,
        b.booking_code,
        b.booking_scope,
        b.user_id,
        COALESCE(u.name, 'Pengguna Terhapus') AS customer_name,
        COALESCE(u.phone_number, '-') AS customer_phone,
        COALESCE(u.email, '-') AS customer_email,
        b.total_amount,
        b.status AS booking_status,
        TO_CHAR(b.created_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD HH24:MI:SS') AS created_at_formatted,
        TO_CHAR(b.created_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD') AS transaction_date,
        TO_CHAR(b.created_at AT TIME ZONE 'Asia/Jakarta', 'HH24:MI') AS transaction_time,
        ts.id AS slot_id,
        COALESCE(sp.title, 'Coworking Hourly Booking') AS space_title,
        COALESCE(sp.category, 'HOURLY') AS space_category,
        COALESCE(rm.id, fl.id) AS room_id,
        COALESCE(bd_info.floors_list, rm.name, fl.name, 'Lantai 1') AS room_name,
        COALESCE(rm.room_type, fl.room_type, 'FLOOR') AS room_type,
        COALESCE(v.id, fv.id, 1) AS venue_id,
        COALESCE(v.name, fv.name, 'TitikFokus Hub') AS venue_name,
        COALESCE(v.city, fv.city, 'JAKARTA') AS venue_city,
        COALESCE(TO_CHAR(b.booking_date, 'YYYY-MM-DD'), TO_CHAR(ts.slot_date, 'YYYY-MM-DD')) AS slot_date,
        COALESCE(TO_CHAR(b.start_time, 'HH24:MI'), TO_CHAR(ts.start_time, 'HH24:MI')) AS start_time,
        COALESCE(TO_CHAR(b.end_time, 'HH24:MI'), TO_CHAR(ts.end_time, 'HH24:MI')) AS end_time,
        ts.base_price,
        p.id AS payment_id,
        COALESCE(p.payment_method, 'QRIS') AS payment_method,
        COALESCE(p.payment_status, b.status) AS payment_status,
        COALESCE(p.amount_paid, b.total_amount) AS amount_paid,
        TO_CHAR(p.paid_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD HH24:MI:SS') AS paid_at_formatted,
        COALESCE(bd_info.desks_list, '-') AS desks_booked,
        COALESCE(bd_info.total_desks, 1) AS total_desks
      FROM public.bookings b
      LEFT JOIN public.users u ON b.user_id = u.id
      LEFT JOIN public.time_slots ts ON b.slot_id = ts.id
      LEFT JOIN public.spaces sp ON ts.space_id = sp.id
      LEFT JOIN public.rooms rm ON ts.room_id = rm.id
      LEFT JOIN public.venues v ON rm.venue_id = v.id
      LEFT JOIN public.rooms fl ON b.floor_id = fl.id
      LEFT JOIN public.venues fv ON fl.venue_id = fv.id
      LEFT JOIN public.payments p ON p.booking_id = b.id
      LEFT JOIN LATERAL (
        SELECT
          string_agg(COALESCE(dk.desk_number, CONCAT(dk.row_label, dk.seat_number)), ', ' ORDER BY dr.name, dk.row_label, dk.seat_number) AS desks_list,
          string_agg(DISTINCT dr.name, ', ' ORDER BY dr.name) AS floors_list,
          count(*)::int AS total_desks
        FROM public.booking_desks bd
        JOIN public.desks dk ON bd.desk_id = dk.id
        LEFT JOIN public.rooms dr ON dk.room_id = dr.id
        WHERE bd.booking_id = b.id
      ) bd_info ON true
      ${whereClause}
      ORDER BY b.created_at DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2};
    `;

    const metaSql = `
      SELECT
        COUNT(*)::int AS total_count,
        COALESCE(SUM(CASE WHEN b.status = 'PAID' THEN b.total_amount ELSE 0 END), 0)::float AS total_revenue,
        COUNT(*) FILTER (WHERE b.status = 'PAID')::int AS paid_count,
        COUNT(*) FILTER (WHERE b.status = 'PENDING')::int AS pending_count,
        COUNT(*) FILTER (WHERE b.status NOT IN ('PAID', 'PENDING'))::int AS cancelled_count,
        COALESCE(SUM(COALESCE(bd_info.total_desks, 1)), 0)::int AS total_desks
      FROM public.bookings b
      LEFT JOIN public.users u ON b.user_id = u.id
      LEFT JOIN public.time_slots ts ON b.slot_id = ts.id
      LEFT JOIN public.spaces sp ON ts.space_id = sp.id
      LEFT JOIN public.rooms rm ON ts.room_id = rm.id
      LEFT JOIN public.rooms fl ON b.floor_id = fl.id
      LEFT JOIN LATERAL (
        SELECT count(*)::int AS total_desks
        FROM public.booking_desks bd
        WHERE bd.booking_id = b.id
      ) bd_info ON true
      ${whereClause};
    `;

    const [res, metaRes] = await Promise.all([
      query(sql, [...params, limit, offset]),
      query(metaSql, params),
    ]);
    const rows = res.rows;
    const m = metaRes.rows[0] || {};
    const totalCount = Number(m.total_count || 0);
    const totalPages = Math.max(1, Math.ceil(totalCount / limit));

    return NextResponse.json({
      success: true,
      transactions: rows,
      meta: {
        totalCount,
        totalRevenue: Number(m.total_revenue || 0),
        totalDesks: Number(m.total_desks || 0),
        totalTickets: Number(m.total_desks || 0),
        paidCount: Number(m.paid_count || 0),
        pendingCount: Number(m.pending_count || 0),
        cancelledCount: Number(m.cancelled_count || 0),
      },
      pagination: {
        page,
        limit,
        totalCount,
        totalPages,
      },
    });
  } catch (error) {
    console.error("GET /api/admin/transactions error:", error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}
