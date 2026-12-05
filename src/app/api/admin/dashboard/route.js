import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { initDatabase } from "@/lib/init-db";
import { computeEffectiveTicketPrice, getPricingSettings } from "@/lib/pricing-db";
import { requireStaff } from "@/lib/session";

export async function GET(request) {
  try {
    const auth = await requireStaff(request);
    if (auth.error) return auth.error;
    const isMaster = auth.user.role === "ADMIN";
    const branchId = isMaster ? null : Number(auth.user.cinemaId || 0);

    try {
      await initDatabase();
    } catch {
      // Continue if already initialized
    }

    const branchParams = isMaster ? [] : [branchId];
    const branchBookingJoin = isMaster
      ? ""
      : "JOIN schedules s_b ON b.schedule_id = s_b.id JOIN studios st_b ON s_b.studio_id = st_b.id";
    const branchBookingWhere = isMaster ? "" : "WHERE st_b.cinema_id = $1";
    const branchBookingAnd = isMaster ? "" : "AND st_b.cinema_id = $1";

    // 1. Fetch real metrics from PostgreSQL
    const [
      cinemaCountRes,
      studioCountRes,
      seatCountRes,
      movieCountRes,
      nowShowingCountRes,
      advanceCountRes,
      scheduleCountRes,
      userCountRes,
      bookingStatsRes,
      ticketStatsRes,
      stockStatsRes,
    ] = await Promise.all([
      isMaster ? query("SELECT COUNT(*) FROM cinemas") : query("SELECT COUNT(*) FROM cinemas WHERE id = $1", branchParams),
      isMaster ? query("SELECT COUNT(*) FROM studios") : query("SELECT COUNT(*) FROM studios WHERE cinema_id = $1", branchParams),
      isMaster
        ? query("SELECT COUNT(*) FROM seats")
        : query("SELECT COUNT(*) FROM seats se JOIN studios st ON se.studio_id = st.id WHERE st.cinema_id = $1", branchParams),
      query("SELECT COUNT(*) FROM movies"),
      query("SELECT COUNT(*) FROM movies WHERE status = 'NOW_SHOWING'"),
      query("SELECT COUNT(*) FROM movies WHERE status = 'ADVANCE'"),
      isMaster
        ? query("SELECT COUNT(*) FROM schedules")
        : query("SELECT COUNT(*) FROM schedules s JOIN studios st ON s.studio_id = st.id WHERE st.cinema_id = $1", branchParams),
      isMaster ? query("SELECT COUNT(*) FROM users") : query("SELECT COUNT(*) FROM users WHERE cinema_id = $1", branchParams),
      query(`
        SELECT
          COUNT(*)::int AS total_bookings,
          COUNT(*) FILTER (WHERE b.status = 'PAID')::int AS paid_bookings,
          COUNT(*) FILTER (WHERE b.status IN ('CANCELLED', 'EXPIRED'))::int AS refunded_bookings,
          COUNT(*) FILTER (WHERE b.status IN ('CANCELLED', 'EXPIRED') AND DATE(b.created_at AT TIME ZONE 'Asia/Jakarta') = (NOW() AT TIME ZONE 'Asia/Jakarta')::date)::int AS today_refunded,
          COALESCE(SUM(b.total_amount) FILTER (WHERE b.status = 'PAID'), 0)::float AS total_revenue,
          COALESCE(SUM(b.total_amount) FILTER (WHERE b.status = 'PAID' AND DATE(b.created_at AT TIME ZONE 'Asia/Jakarta') = (NOW() AT TIME ZONE 'Asia/Jakarta')::date), 0)::float AS today_revenue
        FROM bookings b
        ${branchBookingJoin}
        ${branchBookingWhere}
      `, branchParams),
      query(`
        SELECT
          COUNT(*) FILTER (WHERE b.status = 'PAID')::int AS total_tickets_sold,
          COUNT(*) FILTER (WHERE b.status = 'PAID' AND DATE(b.created_at AT TIME ZONE 'Asia/Jakarta') = (NOW() AT TIME ZONE 'Asia/Jakarta')::date)::int AS today_tickets_sold,
          COUNT(*) FILTER (WHERE bs.seat_status = 'CHECKED_IN')::int AS checked_in_count
        FROM booking_seats bs
        JOIN bookings b ON bs.booking_id = b.id
        ${branchBookingJoin}
        ${branchBookingWhere}
      `, branchParams),
      query(`
        SELECT
          COALESCE((
            SELECT SUM(st.total_capacity)
            FROM schedules s
            JOIN studios st ON s.studio_id = st.id
            WHERE s.status = 'OPEN' ${isMaster ? "" : "AND st.cinema_id = $1"}
          ), 0)::int AS total_open_capacity,
          COALESCE((
            SELECT COUNT(*)
            FROM booking_seats bs
            JOIN schedules s ON bs.schedule_id = s.id
            JOIN studios st ON s.studio_id = st.id
            WHERE s.status = 'OPEN' AND bs.seat_status IN ('LOCKED', 'BOOKED', 'CHECKED_IN') ${isMaster ? "" : "AND st.cinema_id = $1"}
          ), 0)::int AS booked_open_seats,
          COALESCE((
            SELECT SUM(st.total_capacity)
            FROM schedules s
            JOIN studios st ON s.studio_id = st.id
            WHERE s.show_date = (NOW() AT TIME ZONE 'Asia/Jakarta')::date AND s.status = 'OPEN' ${isMaster ? "" : "AND st.cinema_id = $1"}
          ), 0)::int AS today_open_capacity,
          COALESCE((
            SELECT COUNT(*)
            FROM booking_seats bs
            JOIN schedules s ON bs.schedule_id = s.id
            JOIN studios st ON s.studio_id = st.id
            WHERE s.show_date = (NOW() AT TIME ZONE 'Asia/Jakarta')::date AND s.status = 'OPEN' AND bs.seat_status IN ('LOCKED', 'BOOKED', 'CHECKED_IN') ${isMaster ? "" : "AND st.cinema_id = $1"}
          ), 0)::int AS today_booked_seats
      `, branchParams),
    ]);

    // 2. Fetch all movies with poster & schedule summary
    const moviesRes = await query(`
      SELECT 
        m.id, 
        m.title, 
        m.genre, 
        m.duration_minutes, 
        m.age_rating, 
        m.release_date, 
        m.status, 
        m.poster_src,
        m.badge_format,
        m.synopsis,
        COUNT(s.id) AS schedule_count
      FROM movies m
      LEFT JOIN schedules s ON s.movie_id = m.id
      GROUP BY m.id
      ORDER BY m.id ASC
    `);

    // 3. Fetch all cinemas
    const cinemasRes = isMaster
      ? await query(`
          SELECT id, name, city, address
          FROM cinemas
          ORDER BY id ASC
        `)
      : await query(
          `SELECT id, name, city, address
           FROM cinemas
           WHERE id = $1
           ORDER BY id ASC`,
          branchParams
        );

    // 4. Fetch all studios with cinema info
    const studiosRes = await query(`
      SELECT 
        s.id, 
        s.cinema_id,
        s.name, 
        s.studio_type, 
        s.total_capacity,
        c.name AS cinema_name,
        c.city AS cinema_city
      FROM studios s
      JOIN cinemas c ON s.cinema_id = c.id
      ${isMaster ? "" : "WHERE s.cinema_id = $1"}
      ORDER BY s.id ASC
    `, branchParams);

    // 5. Fetch schedules with movie, studio, and cinema info
    const schedulesRes = await query(`
      SELECT 
        s.id,
        s.movie_id,
        s.studio_id,
        TO_CHAR(s.show_date, 'YYYY-MM-DD') AS show_date,
        s.start_time,
        s.end_time,
        s.base_price,
        s.status,
        m.title AS movie_title,
        m.duration_minutes,
        m.age_rating,
        COALESCE(m.base_price, s.base_price, 35000) AS movie_base_price,
        st.name AS studio_name,
        st.studio_type,
        st.cinema_id,
        COALESCE(st.weekday_price, 35000) AS weekday_price,
        COALESCE(st.weekday_surcharge, 0) AS weekday_surcharge,
        COALESCE(st.weekend_surcharge, 10000) AS weekend_surcharge,
        COALESCE(st.holiday_surcharge, 10000) AS holiday_surcharge,
        c.name AS cinema_name
      FROM schedules s
      JOIN movies m ON s.movie_id = m.id
      JOIN studios st ON s.studio_id = st.id
      JOIN cinemas c ON st.cinema_id = c.id
      ${isMaster ? "" : "WHERE st.cinema_id = $1"}
      ORDER BY s.show_date ASC, s.start_time ASC
    `, branchParams);

    // 5. Fetch registered users (excluding password_hash) with branch info
    const usersRes = await query(`
      SELECT 
        u.id, 
        u.name, 
        u.email, 
        u.phone_number, 
        u.role, 
        u.cinema_id,
        c.name AS cinema_name,
        u.created_at
      FROM users u
      LEFT JOIN cinemas c ON u.cinema_id = c.id
      ${isMaster ? "" : "WHERE u.cinema_id = $1"}
      ORDER BY u.id ASC
    `, branchParams);

    // 6. Fetch recent bookings with booking_seats summary
    const bookingsRes = await query(`
      SELECT 
        b.id,
        b.booking_code,
        b.total_amount,
        b.status,
        b.created_at,
        COALESCE(u.name, 'Pengguna Terhapus') AS customer_name,
        COALESCE(u.phone_number, '-') AS customer_phone,
        m.title AS movie_title,
        st.name AS studio_name,
        COUNT(bs.id) AS seat_count
      FROM bookings b
      LEFT JOIN users u ON b.user_id = u.id
      JOIN schedules s ON b.schedule_id = s.id
      JOIN movies m ON s.movie_id = m.id
      JOIN studios st ON s.studio_id = st.id
      LEFT JOIN booking_seats bs ON bs.booking_id = b.id
      ${isMaster ? "" : "WHERE st.cinema_id = $1"}
      GROUP BY b.id, u.name, u.phone_number, m.title, st.name
      ORDER BY b.created_at DESC
      LIMIT 10
    `, branchParams);

    // 7. Fetch recent audit logs (Master Admin only)
    const auditRes = isMaster
      ? await query(`
          SELECT 
            id, 
            table_name, 
            record_id, 
            action_type, 
            changed_by, 
            created_at
          FROM audit_logs
          ORDER BY created_at DESC
          LIMIT 50
        `)
      : { rows: [] };

    // 8. Fetch Real Executive Analytics & Rankings
    const [
      topProductsRes,
      topBuyersRes,
      dailyAnalyticsRes,
      hourlyTodayRes,
      hourlyAllRes,
      monthlyTrendRes,
      yearlyTrendRes,
    ] = await Promise.all([
      query(`
        SELECT 
          m.id,
          m.title,
          COUNT(bs.id)::int AS tickets_sold,
          COALESCE(SUM(bs.final_price), 0)::float AS revenue
        FROM movies m
        LEFT JOIN schedules s ON s.movie_id = m.id
        ${isMaster ? "" : "JOIN studios st_b ON s.studio_id = st_b.id AND st_b.cinema_id = $1"}
        LEFT JOIN bookings b ON b.schedule_id = s.id AND b.status = 'PAID'
        LEFT JOIN booking_seats bs ON bs.booking_id = b.id
        GROUP BY m.id, m.title
        ORDER BY tickets_sold DESC, revenue DESC, m.id ASC
        LIMIT 5
      `, branchParams),
      query(`
        SELECT 
          u.id,
          u.name,
          u.email,
          COUNT(b.id)::int AS total_orders,
          COALESCE(SUM(sc.cnt), 0)::int AS tickets_bought,
          COALESCE(SUM(b.total_amount), 0)::float AS total_spent
        FROM users u
        JOIN bookings b ON b.user_id = u.id AND b.status = 'PAID'
        ${branchBookingJoin}
        LEFT JOIN (
          SELECT booking_id, COUNT(*)::int AS cnt
          FROM booking_seats
          GROUP BY booking_id
        ) sc ON sc.booking_id = b.id
        ${branchBookingWhere}
        GROUP BY u.id, u.name, u.email
        ORDER BY tickets_bought DESC, total_spent DESC
        LIMIT 5
      `, branchParams),
      query(`
        SELECT 
          TO_CHAR(b.created_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD') AS date_str,
          COALESCE(SUM(sc.cnt), 0)::int AS tickets,
          COALESCE(SUM(b.total_amount), 0)::float AS revenue
        FROM bookings b
        ${branchBookingJoin}
        LEFT JOIN (
          SELECT booking_id, COUNT(*)::int AS cnt
          FROM booking_seats
          GROUP BY booking_id
        ) sc ON sc.booking_id = b.id
        WHERE b.status = 'PAID'
          AND b.created_at >= NOW() - INTERVAL '90 days'
          ${branchBookingAnd}
        GROUP BY date_str
        ORDER BY date_str ASC
      `, branchParams),
      query(`
        SELECT 
          EXTRACT(HOUR FROM b.created_at AT TIME ZONE 'Asia/Jakarta')::int AS hour_num,
          COUNT(DISTINCT b.id)::int AS orders,
          COALESCE(SUM(b.total_amount), 0)::float AS revenue
        FROM bookings b
        ${branchBookingJoin}
        WHERE b.status = 'PAID'
          AND DATE(b.created_at AT TIME ZONE 'Asia/Jakarta') = (NOW() AT TIME ZONE 'Asia/Jakarta')::date
          ${branchBookingAnd}
        GROUP BY hour_num
        ORDER BY hour_num ASC
      `, branchParams),
      query(`
        SELECT 
          EXTRACT(HOUR FROM b.created_at AT TIME ZONE 'Asia/Jakarta')::int AS hour_num,
          COUNT(DISTINCT b.id)::int AS orders,
          COALESCE(SUM(b.total_amount), 0)::float AS revenue
        FROM bookings b
        ${branchBookingJoin}
        WHERE b.status = 'PAID'
          ${branchBookingAnd}
        GROUP BY hour_num
        ORDER BY hour_num ASC
      `, branchParams),
      query(`
        SELECT 
          TO_CHAR(b.created_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM') AS period,
          TO_CHAR(b.created_at AT TIME ZONE 'Asia/Jakarta', 'Mon') AS label,
          COUNT(DISTINCT b.id)::int AS orders,
          COALESCE(SUM(b.total_amount), 0)::float AS revenue
        FROM bookings b
        ${branchBookingJoin}
        WHERE b.status = 'PAID'
          AND b.created_at >= NOW() - INTERVAL '12 months'
          ${branchBookingAnd}
        GROUP BY period, label
        ORDER BY period ASC
      `, branchParams),
      query(`
        SELECT 
          TO_CHAR(b.created_at AT TIME ZONE 'Asia/Jakarta', 'YYYY') AS label,
          COUNT(DISTINCT b.id)::int AS orders,
          COALESCE(SUM(b.total_amount), 0)::float AS revenue
        FROM bookings b
        ${branchBookingJoin}
        WHERE b.status = 'PAID'
          ${branchBookingAnd}
        GROUP BY label
        ORDER BY label ASC
      `, branchParams),
    ]);

    const bStats = bookingStatsRes.rows[0];
    const tStats = ticketStatsRes.rows[0];
    const sStats = stockStatsRes.rows[0];

    const availableStockAll = Math.max(0, (sStats.total_open_capacity || 0) - (sStats.booked_open_seats || 0));
    const availableStockToday = Math.max(0, (sStats.today_open_capacity || 0) - (sStats.today_booked_seats || 0));

    return NextResponse.json({
      success: true,
      data: {
        metrics: {
          totalCinemas: parseInt(cinemaCountRes.rows[0].count, 10),
          totalStudios: parseInt(studioCountRes.rows[0].count, 10),
          totalSeats: parseInt(seatCountRes.rows[0].count, 10),
          totalMovies: parseInt(movieCountRes.rows[0].count, 10),
          nowShowingCount: parseInt(nowShowingCountRes.rows[0].count, 10),
          advanceCount: parseInt(advanceCountRes.rows[0].count, 10),
          totalSchedules: parseInt(scheduleCountRes.rows[0].count, 10),
          totalUsers: parseInt(userCountRes.rows[0].count, 10),
          totalBookings: bStats.total_bookings || 0,
          paidBookings: bStats.paid_bookings || 0,
          refundedBookings: bStats.refunded_bookings || 0,
          todayRefunded: bStats.today_refunded || 0,
          totalRevenue: bStats.total_revenue || 0,
          todayRevenue: bStats.today_revenue || 0,
          totalTicketsSold: tStats.total_tickets_sold || 0,
          todayTicketsSold: tStats.today_tickets_sold || 0,
          checkedInCount: tStats.checked_in_count || 0,
          availableStockAll,
          availableStockToday,
        },
        analytics: {
          daily90: dailyAnalyticsRes.rows,
        },
        salesTrend: {
          hourlyToday: hourlyTodayRes.rows,
          hourlyAll: hourlyAllRes.rows,
          monthly: monthlyTrendRes.rows,
          yearly: yearlyTrendRes.rows,
        },
        topProducts: topProductsRes.rows,
        topBuyers: topBuyersRes.rows,
        cinemas: cinemasRes.rows,
        movies: moviesRes.rows,
        studios: studiosRes.rows,
        schedules: await (async () => {
          const pricingSettings = await getPricingSettings();
          return schedulesRes.rows.map((sch) => {
            const effective = computeEffectiveTicketPrice({
              basePrice: sch.movie_base_price,
              studioWeekdayPrice: sch.weekday_price,
              studioWeekdaySurcharge: sch.weekday_surcharge,
              weekendSurcharge: sch.weekend_surcharge,
              holidaySurcharge: sch.holiday_surcharge,
              showDate: sch.show_date,
              holidayDates: pricingSettings.holidayDates,
              weekendDays: pricingSettings.weekendDays,
            });
            return {
              ...sch,
              price: effective.price,
              price_type: effective.priceType,
            };
          });
        })(),
        users: usersRes.rows,
        recentBookings: bookingsRes.rows,
        auditLogs: auditRes.rows,
      },
    });
  } catch (error) {
    console.error("Admin dashboard API error:", error.message);
    return NextResponse.json(
      { success: false, error: "Gagal mengambil data dashboard: " + error.message },
      { status: 500 }
    );
  }
}
