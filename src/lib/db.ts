import { Pool } from "pg";

const globalForPg = globalThis as typeof globalThis & { buybackPgPool?: Pool };

export const db = globalForPg.buybackPgPool ?? new Pool({
  host: process.env.PGHOST,
  port: Number(process.env.PGPORT ?? 5432),
  database: process.env.PGDATABASE,
  user: process.env.PGUSER,
  password: process.env.PGPASSWORD,
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
});

if (process.env.NODE_ENV !== "production") globalForPg.buybackPgPool = db;

