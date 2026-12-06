import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { requireStaff } from "@/lib/session";


export async function GET(request) {
  try {
    const auth = await requireStaff(request);
    if (auth.error) return auth.error;

    const { searchParams } = new URL(request.url);
    const startDate = searchParams.get("startDate"); // YYYY-MM-DD
    const endDate = searchParams.get("endDate");     // YYYY-MM-DD
    const cinemaId = searchParams.get("cinemaId");
    const status = searchParams.get("status");       // ALL, PAID, PENDING, CANCELLED
    const search = searchParams.get("search");
    const exportMode = searchParams.get("export") === "1";
    const page = Math.max(1, Number(searchParams.get("page") || 1) || 1);
    const limit = exportMode
      ? 2000
      : Math.min(100, Math.max(1, Number(searchParams.get("limit") || 20) || 20));
    const offset = exportMode ? 0 : (page - 1) * limit;

    const conditions = [];
    const params = [];

    // Filter Date Range
    if (startDate) {
      params.push(`${startDate} 00:00:00`);
      conditions.push(`b.created_at >= $${params.length}::timestamp`);
    }

    if (endDate) {
      params.push(`${endDate} 23:59:59`);
      conditions.push(`b.created_at <= $${params.length}::timestamp`);
    }

    // Filter Cinema Branch (Multi-tenant) - strictly enforce branch isolation for non-master staff
    if (auth.user.role !== "ADMIN") {
      params.push(Number(auth.user.cinemaId || 0));
      conditions.push(`st.cinema_id = $${params.length}`);
    } else if (cinemaId && cinemaId !== "ALL") {
      params.push(Number(cinemaId));
      conditions.push(`st.cinema_id = $${params.length}`);
    }

    // Filter Status
    if (status && status !== "ALL") {
      params.push(status);
      conditions.push(`b.status = $${params.length}`);
    }

    // Search Query (Kode Booking, Nama, Film, No HP)
    if (search && search.trim() !== "") {
      params.push(`%${search.trim().toLowerCase()}%`);
      const pIdx = params.length;
      conditions.push(`(
        LOWER(b.booking_code) LIKE $${pIdx} OR
        LOWER(u.name) LIKE $${pIdx} OR
        LOWER(u.phone_number) LIKE $${pIdx} OR
        LOWER(m.title) LIKE $${pIdx}
      )`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const sql = `
      SELECT
        b.id,
        b.booking_code,
        b.user_id,
        COALESCE(u.name, 'Pengguna Terhapus') AS customer_name,
        COALESCE(u.phone_number, '-') AS customer_phone,
        COALESCE(u.email, '-') AS customer_email,
        b.total_amount,
        b.status AS booking_status,
        TO_CHAR(b.created_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD HH24:MI:SS') AS created_at_formatted,
        TO_CHAR(b.created_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD') AS transaction_date,
        TO_CHAR(b.created_at AT TIME ZONE 'Asia/Jakarta', 'HH24:MI') AS transaction_time,
        s.id AS schedule_id,
        m.title AS movie_title,
        m.genre AS movie_genre,
        st.id AS studio_id,
        st.name AS studio_name,
        st.studio_type,
        c.id AS cinema_id,
        c.name AS cinema_name,
        c.city AS cinema_city,
        TO_CHAR(s.show_date, 'YYYY-MM-DD') AS show_date,
        TO_CHAR(s.start_time, 'HH24:MI') AS start_time,
        TO_CHAR(s.end_time, 'HH24:MI') AS end_time,
        s.base_price,
        p.id AS payment_id,
        COALESCE(p.payment_method, 'QRIS') AS payment_method,
        COALESCE(p.payment_status, b.status) AS payment_status,
        COALESCE(p.amount_paid, b.total_amount) AS amount_paid,
        TO_CHAR(p.paid_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD HH24:MI:SS') AS paid_at_formatted,
        COALESCE(bs_info.seats_list, '-') AS seats_booked,
        COALESCE(bs_info.total_seats, 1) AS total_tickets
      FROM bookings b
      LEFT JOIN public.users u ON b.user_id = u.id
      JOIN schedules s ON b.schedule_id = s.id
      JOIN movies m ON s.movie_id = m.id
      JOIN studios st ON s.studio_id = st.id
      JOIN cinemas c ON st.cinema_id = c.id
      LEFT JOIN payments p ON p.booking_id = b.id
      LEFT JOIN LATERAL (
        SELECT 
          string_agg(CONCAT(se.row_label, se.seat_number), ', ' ORDER BY se.row_label, se.seat_number) AS seats_list,
          count(*)::int AS total_seats
        FROM booking_seats bs
        JOIN seats se ON bs.seat_id = se.id
        WHERE bs.booking_id = b.id
      ) bs_info ON true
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
        COALESCE(SUM(COALESCE(bs_info.total_seats, 1)), 0)::int AS total_tickets
      FROM bookings b
      LEFT JOIN public.users u ON b.user_id = u.id
      JOIN schedules s ON b.schedule_id = s.id
      JOIN movies m ON s.movie_id = m.id
      JOIN studios st ON s.studio_id = st.id
      LEFT JOIN LATERAL (
        SELECT count(*)::int AS total_seats
        FROM booking_seats bs
        WHERE bs.booking_id = b.id
      ) bs_info ON true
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
        totalTickets: Number(m.total_tickets || 0),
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
