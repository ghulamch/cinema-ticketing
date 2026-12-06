import { Pool } from "pg";

export function getPool() {
  if (!globalThis.__cinepolosPgPool) {
    if (!process.env.DATABASE_URL) {
      console.warn("DATABASE_URL is not set in environment.");
      return null;
    }

    // Determine SSL settings: hosted Postgres (Supabase, Neon, etc.) requires SSL
    const isLocal =
      process.env.DATABASE_URL.includes("localhost") ||
      process.env.DATABASE_URL.includes("127.0.0.1");

    const newPool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: isLocal ? false : { rejectUnauthorized: false },
      options: "-c search_path=public",
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 30000,
      keepAlive: true,
      keepAliveInitialDelayMillis: 10000,
    });

    newPool.on("error", (err) => {
      console.error("Unexpected error on idle PostgreSQL client", err.message);
    });

    globalThis.__cinepolosPgPool = newPool;
  }
  return globalThis.__cinepolosPgPool;
}

export async function closePool() {
  if (globalThis.__cinepolosPgPool) {
    await globalThis.__cinepolosPgPool.end();
    globalThis.__cinepolosPgPool = null;
  }
}

export async function query(text, params) {
  const p = getPool();
  if (!p) {
    throw new Error("Database connection pool is not configured.");
  }
  try {
    return await p.query(text, params);
  } catch (err) {
    const msg = String(err?.message || "").toLowerCase();
    if (
      msg.includes("timeout") ||
      msg.includes("terminated") ||
      msg.includes("econnreset") ||
      msg.includes("etimedout")
    ) {
      return await p.query(text, params);
    }
    throw err;
  }
}
