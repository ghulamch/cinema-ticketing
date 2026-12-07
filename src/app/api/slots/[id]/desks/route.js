import { NextResponse } from "next/server";
import { query } from "@/lib/db";

export async function GET(request, context) {
  try {
    const { id } = await context.params;
    const slotId = Number(id);
    const { searchParams } = new URL(request.url);
    const sessionId = searchParams.get("sessionId") || "";

    if (!slotId) {
      return NextResponse.json({ success: false, error: "slotId tidak valid." }, { status: 400 });
    }

    await query("DELETE FROM public.desk_locks WHERE expires_at <= NOW()").catch(() => {});

    const slotRes = await query(
      `SELECT
         ts.id,
         ts.space_id,
         ts.room_id,
         TO_CHAR(ts.slot_date, 'YYYY-MM-DD') AS slot_date,
         ts.start_time,
         ts.end_time,
         ts.base_price,
         sp.title AS space_title,
         sp.image_src,
         sp.capacity_label,
         sp.booking_mode,
         rm.name AS room_name,
         rm.room_type,
         rm.total_capacity,
         COALESCE(rm.vip_surcharge, 15000) AS vip_surcharge,
         COALESCE(rm.sweetbox_surcharge, 20000) AS sweetbox_surcharge,
         v.id AS venue_id,
         v.name AS venue_name,
         v.city AS venue_city,
         v.address AS venue_address
       FROM public.time_slots ts
       JOIN public.spaces sp ON ts.space_id = sp.id
       JOIN public.rooms rm ON ts.room_id = rm.id
       JOIN public.venues v ON rm.venue_id = v.id
       WHERE ts.id = $1
       LIMIT 1`,
      [slotId]
    );

    if (slotRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: "Sesi waktu tidak ditemukan." }, { status: 404 });
    }

    const slot = slotRes.rows[0];

    const [desksRes, bookedRes, locksRes] = await Promise.all([
      query(
        `SELECT id, row_label, desk_number, desk_tier, price_multiplier
         FROM public.desks
         WHERE room_id = $1
         ORDER BY row_label ASC, desk_number ASC`,
        [slot.room_id]
      ),
      query(
        `SELECT bd.desk_id
         FROM public.booking_desks bd
         JOIN public.bookings b ON bd.booking_id = b.id
         WHERE bd.slot_id = $1
           AND b.status NOT IN ('CANCELLED', 'EXPIRED', 'FAILED')`,
        [slotId]
      ),
      query(
        `SELECT desk_id, session_id
         FROM public.desk_locks
         WHERE slot_id = $1 AND expires_at > NOW()`,
        [slotId]
      ),
    ]);

    const bookedIds = new Set(bookedRes.rows.map((r) => Number(r.desk_id)));
    const otherLocks = new Set();
    const myLocks = new Set();

    for (const l of locksRes.rows) {
      const dId = Number(l.desk_id);
      if (sessionId && l.session_id === sessionId) {
        myLocks.add(dId);
      } else {
        otherLocks.add(dId);
      }
    }

    const desks = desksRes.rows.map((d) => {
      const idNum = Number(d.id);
      let status = "AVAILABLE";
      if (bookedIds.has(idNum)) status = "BOOKED";
      else if (otherLocks.has(idNum)) status = "LOCKED_BY_OTHER";
      else if (myLocks.has(idNum)) status = "LOCKED_BY_ME";
      return {
        ...d,
        code: `${d.row_label}${d.desk_number}`,
        status,
      };
    });

    const hasAnyBookedOrOtherLocked = desks.some(
      (d) => d.status === "BOOKED" || d.status === "LOCKED_BY_OTHER"
    );

    return NextResponse.json({
      success: true,
      slot,
      desks,
      wholeRoomAvailable: !hasAnyBookedOrOtherLocked && desks.length > 0,
    });
  } catch (error) {
    console.error("GET /api/slots/[id]/desks error:", error);
    return NextResponse.json({ success: false, error: "Gagal memuat denah meja." }, { status: 500 });
  }
}
