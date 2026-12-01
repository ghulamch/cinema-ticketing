import nextEnv from "@next/env";
const { loadEnvConfig } = nextEnv;
loadEnvConfig(process.cwd());

import { initDatabase } from "../src/lib/init-db.js";
import { query, closePool } from "../src/lib/db.js";

async function main() {
  try {
    console.log("Starting PostgreSQL migration...");
    const res = await initDatabase();
    console.log("Migration and seeding finished successfully:", res);

    // Verify all 10 tables in public schema
    const tablesRes = await query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      ORDER BY table_name;
    `);
    console.log("Existing tables in public schema:", tablesRes.rows.map(r => r.table_name));

    // Count rows in seeded tables
    const counts = await query(`
      SELECT 'cinemas' as tbl, count(*) FROM cinemas UNION ALL
      SELECT 'studios', count(*) FROM studios UNION ALL
      SELECT 'seats', count(*) FROM seats UNION ALL
      SELECT 'movies', count(*) FROM movies UNION ALL
      SELECT 'schedules', count(*) FROM schedules UNION ALL
      SELECT 'users', count(*) FROM users UNION ALL
      SELECT 'bookings', count(*) FROM bookings UNION ALL
      SELECT 'booking_seats', count(*) FROM booking_seats UNION ALL
      SELECT 'payments', count(*) FROM payments UNION ALL
      SELECT 'audit_logs', count(*) FROM audit_logs;
    `);
    console.log("Table row counts:");
    console.table(counts.rows);

    // Verify seeded users & roles
    const usersRes = await query(`
      SELECT id, name, email, phone_number, role 
      FROM users 
      ORDER BY id ASC;
    `);
    console.log("Registered Users & Roles in PostgreSQL:");
    console.table(usersRes.rows);
  } catch (err) {
    console.error("Migration failed:", err.message);
    process.exitCode = 1;
  } finally {
    await closePool();
  }
}

main();
