import { query } from "./db.js";

/**
 * Ensures points columns exist on users and bookings tables.
 * Uses a process-wide flag after first run to avoid redundant DDL.
 */
export async function ensurePointsSchema(db = { query }) {
  if (globalThis.__titikfokusPointsSchemaReady) return;
  await db.query(`
    ALTER TABLE public.users
      ADD COLUMN IF NOT EXISTS points_balance INTEGER DEFAULT 0;
  `);
  await db.query(`
    ALTER TABLE public.bookings
      ADD COLUMN IF NOT EXISTS points_used INTEGER DEFAULT 0,
      ADD COLUMN IF NOT EXISTS points_earned INTEGER DEFAULT 0,
      ADD COLUMN IF NOT EXISTS points_settled BOOLEAN DEFAULT FALSE,
      ADD COLUMN IF NOT EXISTS points_refunded BOOLEAN DEFAULT FALSE;
  `);
  globalThis.__titikfokusPointsSchemaReady = true;
}

/**
 * Calculates 10% cashback points (in Rupiah) from the net non-point amount paid.
 */
export function calculatePointsEarned(netCashPaid) {
  const amt = Math.max(0, Number(netCashPaid) || 0);
  return Math.floor(amt * 0.1);
}

/**
 * Atomically awards points_earned to the booking owner once the booking becomes PAID.
 * Safe to call from both webhook and status-polling handlers (idempotent).
 */
export async function settleBookingPoints(bookingId, db = { query }) {
  if (!bookingId) return 0;
  await ensurePointsSchema(db);
  const res = await db.query(
    `UPDATE public.bookings
     SET points_settled = TRUE
     WHERE id = $1
       AND status IN ('PAID', 'CONFIRMED')
       AND COALESCE(points_settled, FALSE) = FALSE
     RETURNING user_id, COALESCE(points_earned, 0)::int AS points_earned`,
    [Number(bookingId)]
  );
  if (res.rows.length === 0) return 0;
  const { user_id: userId, points_earned: earned } = res.rows[0];
  if (userId && earned > 0) {
    await db.query(
      `UPDATE public.users
       SET points_balance = COALESCE(points_balance, 0) + $1
       WHERE id = $2`,
      [earned, userId]
    );
    await db.query(
      `INSERT INTO public.point_transactions (user_id, booking_id, delta_amount, tx_type, note)
       VALUES ($1, $2, $3, 'EARN', 'Cashback 10% pembayaran non-poin')`,
      [userId, Number(bookingId), earned]
    ).catch(() => {});
  }
  return earned;
}

/**
 * Atomically refunds points_used to the booking owner if a PENDING booking fails,
 * expires, or is cancelled.
 */
export async function refundBookingPoints(bookingId, db = { query }) {
  if (!bookingId) return 0;
  await ensurePointsSchema(db);
  const res = await db.query(
    `UPDATE public.bookings
     SET points_refunded = TRUE
     WHERE id = $1
       AND status IN ('FAILED', 'EXPIRED', 'CANCELLED')
       AND COALESCE(points_refunded, FALSE) = FALSE
       AND COALESCE(points_used, 0) > 0
     RETURNING user_id, COALESCE(points_used, 0)::int AS points_used`,
    [Number(bookingId)]
  );
  if (res.rows.length === 0) return 0;
  const { user_id: userId, points_used: used } = res.rows[0];
  if (userId && used > 0) {
    await db.query(
      `UPDATE public.users
       SET points_balance = COALESCE(points_balance, 0) + $1
       WHERE id = $2`,
      [used, userId]
    );
    await db.query(
      `INSERT INTO public.point_transactions (user_id, booking_id, delta_amount, tx_type, note)
       VALUES ($1, $2, $3, 'REFUND', 'Pengembalian poin booking gagal/kedaluwarsa')`,
      [userId, Number(bookingId), used]
    ).catch(() => {});
  }
  return used;
}
