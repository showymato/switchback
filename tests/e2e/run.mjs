/**
 * Browser tests against a production build.
 *
 *   npm run build && npm run test:e2e
 *
 * Needs a *local* Postgres in DATABASE_URL, migrated and seeded (see SETUP.md), and the same
 * ADMIN_BOOTSTRAP_* and DEMO_ACCOUNT_PASSWORD values used to seed it. Payments are simulated.
 */
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import pg from "pg";
import { chromium } from "playwright";
import { access } from "./access.mjs";
import { crawl } from "./crawl.mjs";
import { journey } from "./journey.mjs";
import { operations } from "./operations.mjs";
import { prelaunch } from "./prelaunch.mjs";

const { hostname } = new URL(process.env.DATABASE_URL ?? "postgres://missing");
if (!["localhost", "127.0.0.1"].includes(hostname)) throw new Error("Browser tests write bookings, so DATABASE_URL must be a local database.");

const port = process.env.E2E_PORT ?? "3939";
const base = `http://localhost:${port}`;
const env = { ...process.env, NEXT_PUBLIC_APP_URL: base, AUTH_SECRET: process.env.AUTH_SECRET || "e2e-only-secret-0123456789abcdefgh", RAZORPAY_KEY_ID: "", RAZORPAY_KEY_SECRET: "", RAZORPAY_WEBHOOK_SECRET: "", RESEND_API_KEY: "", BLOB_READ_WRITE_TOKEN: "" };
let serverErrors = "";
const servers = [];
function start(serverPort, appEnv) {
  const child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(serverPort)], { env: { ...env, APP_ENV: appEnv }, stdio: ["ignore", "ignore", "pipe"] });
  child.stderr.on("data", (d) => (serverErrors += d));
  servers.push(child);
}
async function ready(url) {
  for (let i = 0; i < 60; i++) {
    if (await fetch(`${url}/api/health`).then((r) => r.ok).catch(() => false)) return;
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`${url} didn't start.\n${serverErrors}`);
}
const only = process.argv[2];
const livePort = Number(port) + 1;
if (only !== "prelaunch") start(port, "test");
if (!only || only === "prelaunch") start(livePort, "production");

// Repeated runs would otherwise be stopped by the site's own sign-in limits.
const db = new pg.Client(process.env.DATABASE_URL);
await db.connect();
await db.query("delete from rate_limits");
await db.end();

let failed = 0;
let browser;
try {
  await Promise.all([only !== "prelaunch" && ready(base), (!only || only === "prelaunch") && ready(`http://localhost:${livePort}`)]);
  mkdirSync("test-results", { recursive: true });
  browser = await chromium.launch();
  const suites = { journey, operations, crawl, access, prelaunch };
  // One suite at a time: together they starve a small computer and time out for no real reason.
  for (const [name, suite] of Object.entries(suites).filter(([name]) => !only || only === name)) {
        const check = (label, ok, detail = "") => {
          if (!ok) failed++;
          console.log(`${ok ? "pass" : "FAIL"}  ${name}: ${label}${ok || !detail ? "" : `\n      ${detail}`}`);
        };
        try {
          await suite({ browser, base: name === "prelaunch" ? `http://localhost:${livePort}` : base, check });
        } catch (err) {
          check("finished", false, String(err.message ?? err).slice(0, 900));
        }
  }
} finally {
  await browser?.close();
  for (const child of servers) child.kill();
}
if (serverErrors) console.log(`\nServer log:\n${serverErrors.slice(0, 4000)}`);
console.log(failed ? `\n${failed} failed` : "\nAll passed");
process.exit(failed ? 1 : 0);
