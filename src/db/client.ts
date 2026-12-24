import { Pool as NeonPool, neonConfig } from "@neondatabase/serverless";
import { drizzle as drizzleNeon } from "drizzle-orm/neon-serverless";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { Pool as PgPool } from "pg";
import ws from "ws";
import * as schema from "./schema";

neonConfig.webSocketConstructor = ws;

export function isLocalDatabase(url: string): boolean {
  const { hostname } = new URL(url);
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]";
}

/**
 * Neon is reached over WebSockets; a Postgres on this machine speaks plain TCP. Both give the
 * same Drizzle query API, so the rest of the app only ever sees one type.
 */
export function connect(url = process.env.DATABASE_URL) {
  if (!url) throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local and fill it in.");
  if (isLocalDatabase(url)) {
    const pool = new PgPool({ connectionString: url });
    const db = drizzlePg(pool, { schema }) as unknown as ReturnType<typeof neon>["db"];
    return { db, local: true, end: () => pool.end() };
  }
  return neon(url);
}

function neon(url: string) {
  const pool = new NeonPool({ connectionString: url });
  return { db: drizzleNeon(pool, { schema }), local: false, end: () => pool.end() };
}
