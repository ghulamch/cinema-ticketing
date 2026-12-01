import nextEnv from "@next/env";
const { loadEnvConfig } = nextEnv;
loadEnvConfig(process.cwd());

import { query, closePool } from "../src/lib/db.js";

async function seedTransactions() {
  try {
    console.log("Seeding realistic transactions across cinemas and dates...");

    // 1. Get cinemas, studios, schedules, users
    const cinemasRes = await query("SELECT id, name FROM cinemas ORDER BY id ASC");
    const schedulesRes = await query(`
      SELECT s.id, s.movie_id, s.studio_id, s.show_date, s.start_time, s.base_price, st.cinema_id, m.title AS movie_title
      FROM schedules s
      JOIN studios st ON s.studio_id = st.id
      JOIN movies m ON s.movie_id = m.id
      ORDER BY s.id ASC
    `);
    const usersRes = await query("SELECT id, name, phone_number, email FROM users ORDER BY id ASC");

    if (schedulesRes.rows.length === 0) {
      console.log("No schedules found to attach transactions to.");
      return;
    }

    const customers = [
      { name: "Muhammad Ilham Pratama", phone: "081234567891", email: "ilham.pratama@gmail.com" },
      { name: "Siti Rahmawati", phone: "082198765432", email: "siti.rahma@yahoo.com" },
      { name: "Budi Santoso", phone: "085612345678", email: "budi.santoso@gmail.com" },
      { name: "Anisa Permata Putri", phone: "087811223344", email: "anisa.permata@gmail.com" },
      { name: "Reza Rahardian Putra", phone: "081399887766", email: "reza.putra@gmail.com" },
      { name: "Dewi Lestari", phone: "082233445566", email: "dewi.lestari@gmail.com" },
      { name: "Fajar Nugraha", phone: "089677889900", email: "fajar.nugraha@gmail.com" },
      { name: "Gita Savitri", phone: "081288990011", email: "gita.savitri@gmail.com" },
      { name: "Hendro Wibowo", phone: "083812349988", email: "hendro.wibowo@gmail.com" },
      { name: "Nadia Amalia", phone: "087766554433", email: "nadia.amalia@gmail.com" },
    ];

    // Ensure customer users exist
    const userIds = [];
    for (const c of customers) {
      const uRes = await query(
        `INSERT INTO users (name, email, phone_number, password_hash, role)
         VALUES ($1, $2, $3, 'hash_sample', 'CUSTOMER')
         ON CONFLICT (email) DO UPDATE SET phone_number = EXCLUDED.phone_number
         RETURNING id`,
        [c.name, c.email, c.phone]
      );
      userIds.push(uRes.rows[0].id);
    }

    // Check existing bookings
    const existCount = await query("SELECT COUNT(*) FROM bookings");
    console.log("Existing bookings:", existCount.rows[0].count);

    const paymentMethods = ["QRIS", "VIRTUAL_ACCOUNT", "CREDIT_CARD", "C_WALLET"];
    const statuses = ["PAID", "PAID", "PAID", "PAID", "PENDING", "CANCELLED"]; // mostly paid
    const rowLetters = ["B", "C", "D", "E", "F"];

    // Generate transactions for:
    // - Today (0 days ago)
    // - Yesterday (1 day ago)
    // - 3 days ago
    // - 7 days ago
    // - 14 days ago
    // - 21 days ago
    // - 28 days ago
    const dayOffsets = [0, 0, 0, 1, 1, 2, 3, 5, 7, 10, 14, 18, 21, 25, 28, 30];

    let inserted = 0;
    for (let i = 0; i < dayOffsets.length; i++) {
      const offset = dayOffsets[i];
      const sched = schedulesRes.rows[i % schedulesRes.rows.length];
      const userId = userIds[i % userIds.length];
      const cust = customers[i % customers.length];
      const status = statuses[i % statuses.length];
      const payMethod = paymentMethods[i % paymentMethods.length];

      // Booking Code format CP-XXXXXX
      const randomCode = `CP-${Math.floor(100000 + Math.random() * 900000)}`;
      const ticketCount = (i % 3) + 1; // 1 to 3 tickets
      const pricePerTicket = Number(sched.base_price) || 45000;
      const totalAmount = ticketCount * pricePerTicket;

      // Date calculation
      const txDate = new Date();
      txDate.setDate(txDate.getDate() - offset);
      txDate.setHours(10 + (i % 12), 15 * (i % 4), 0, 0);

      const bRes = await query(
        `INSERT INTO bookings (booking_code, user_id, schedule_id, total_amount, status, expires_at, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (booking_code) DO NOTHING
         RETURNING id`,
        [
          randomCode,
          userId,
          sched.id,
          totalAmount,
          status,
          new Date(txDate.getTime() + 15 * 60 * 1000), // expires in 15 mins
          txDate,
        ]
      );

      if (bRes.rows.length === 0) continue;
      const bookingId = bRes.rows[0].id;

      // Insert seats for this booking
      const seatsRes = await query(
        "SELECT id, row_label, seat_number FROM seats WHERE studio_id = $1 LIMIT $2",
        [sched.studio_id, ticketCount]
      );

      for (let sIdx = 0; sIdx < seatsRes.rows.length; sIdx++) {
        const st = seatsRes.rows[sIdx];
        const qrHash = `QR-${bookingId}-${st.id}-${Date.now().toString(36)}`;
        await query(
          `INSERT INTO booking_seats (booking_id, schedule_id, seat_id, final_price, seat_status, qr_token, checked_in_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT DO NOTHING`,
          [
            bookingId,
            sched.id,
            st.id,
            pricePerTicket,
            status === "PAID" ? "BOOKED" : "LOCKED",
            qrHash,
            status === "PAID" && offset >= 2 ? new Date(txDate.getTime() + 60 * 60 * 1000) : null,
          ]
        );
      }

      // Insert payment record
      await query(
        `INSERT INTO payments (booking_id, payer_name, payment_method, amount_paid, payment_status, paid_at)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          bookingId,
          cust.name,
          payMethod,
          totalAmount,
          status === "PAID" ? "SETTLED" : status === "PENDING" ? "UNPAID" : "FAILED",
          status === "PAID" ? txDate : null,
        ]
      );

      inserted++;
    }

    console.log(`Successfully seeded ${inserted} realistic transactions across 30 days.`);
  } catch (err) {
    console.error("Error seeding transactions:", err.message);
  } finally {
    await closePool();
  }
}

seedTransactions();
