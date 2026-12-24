import { config } from "dotenv";
config({ path: ".env.local", quiet: true });
import { migrate as migrateNeon } from "drizzle-orm/neon-serverless/migrator";
import { migrate as migratePg } from "drizzle-orm/node-postgres/migrator";
import { connect } from "./client";

async function main() {
  const { db, local, end } = connect();
  const host = new URL(process.env.DATABASE_URL!).hostname;
  console.log(`Running migrations on ${host}...`);
  const options = { migrationsFolder: "./drizzle" };
  if (local) await migratePg(db as unknown as Parameters<typeof migratePg>[0], options);
  else await migrateNeon(db, options);
  console.log("Migrations complete.");
  await end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
