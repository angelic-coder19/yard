// Postgres client for Yard. Server-only: never import this from a client component.
//
// One shared connection pool per server process. Each query borrows an open
// connection and returns it, instead of opening a new TCP connection per request.
import { Pool } from "pg";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  // Fail fast at startup with a clear message. Never print the URL itself: it holds the password.
  throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local.");
}

function createPool(): Pool {
  const pool = new Pool({
    connectionString,
    max: 10, // upper bound on open connections from this process
    idleTimeoutMillis: 30_000, // close connections idle for 30s
    connectionTimeoutMillis: 5_000, // give up waiting for a connection after 5s
  });

  // An idle connection can error (e.g. Postgres restarts). Without this handler
  // Node treats it as an unhandled error and crashes the server.
  pool.on("error", (err) => {
    console.error("Postgres pool error:", err.message);
  });

  return pool;
}

// In dev, Next hot-reloads modules on every save. Without caching the pool on
// globalThis, each reload would create a new pool and leak connections until
// Postgres hits max_connections.
const globalForDb = globalThis as unknown as { yardPool?: Pool };

export const pool: Pool = globalForDb.yardPool ?? createPool();

if (process.env.NODE_ENV !== "production") {
  globalForDb.yardPool = pool;
}
