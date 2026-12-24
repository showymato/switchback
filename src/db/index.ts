import { connect } from "./client";

declare global {
  var __goibexDb: ReturnType<typeof connect> | undefined;
}

const connection = globalThis.__goibexDb ?? connect();
if (process.env.NODE_ENV !== "production") globalThis.__goibexDb = connection;

export const db = connection.db;
export type Database = typeof db;
// The type of `tx` inside db.transaction(async (tx) => ...) — accepted anywhere a
// plain `db` is, so service functions can run standalone or inside a caller's transaction.
export type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];
export type DbClient = Database | Tx;
