import { Pool } from "pg";

let pool;

export function getPool() {
  if (!pool) {
    if (!process.env.DATABASE_URL) {
      console.warn("DATABASE_URL is not set in environment.");
      return null;
    }

    // Determine SSL settings: hosted Postgres (Supabase, Neon, etc.) requires SSL
    const isLocal =
      process.env.DATABASE_URL.includes("localhost") ||
      process.env.DATABASE_URL.includes("127.0.0.1");

    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: isLocal ? false : { rejectUnauthorized: false },
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 15000,
    });

    pool.on("error", (err) => {
      console.error("Unexpected error on idle PostgreSQL client", err.message);
    });
  }
  return pool;
}

export async function closePool() {
  if (pool) {
    await pool.end();
    pool = null;
  }
}

export async function query(text, params) {
  const p = getPool();
  if (!p) {
    throw new Error("Database connection pool is not configured.");
  }
  return p.query(text, params);
}
