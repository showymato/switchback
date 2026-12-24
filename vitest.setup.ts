import { config } from "dotenv";
config({ path: ".env.test", quiet: true });

/**
 * Tests write and delete rows, so they never read .env.local: that file may point at the live
 * database. Set TEST_DATABASE_URL to use another *local* Postgres.
 */
const url = process.env.TEST_DATABASE_URL ?? "postgres://goibex:local-test-only@localhost:54329/goibex_test";
if (!["localhost", "127.0.0.1", "[::1]"].includes(new URL(url).hostname)) {
  throw new Error("Refusing to run tests against a database that is not on this computer.");
}
process.env.DATABASE_URL = url;
process.env.APP_ENV = "test";
delete process.env.RAZORPAY_KEY_ID;
delete process.env.RAZORPAY_KEY_SECRET;
delete process.env.RESEND_API_KEY;
delete process.env.BLOB_READ_WRITE_TOKEN;
