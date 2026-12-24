# Deployment

The site runs on Vercel. Deploying this version changes what visitors see, so read this first.

## What changes on the live site

- **Bookings close.** The site goes into prelaunch mode until every required check in Admin › Settings and
  launch passes and a super admin opens bookings. People can still browse and leave requests.
- **Demo vehicles disappear.** Listings also need enough photos and approved, in-date documents. If only
  the demo partners exist, the live site will show no vehicles.

## Order

1. Take a database backup: see [BACKUP_AND_RECOVERY.md](BACKUP_AND_RECOVERY.md).
2. Set the Vercel project's Node.js version to 24. Vercel refuses Node 20.
3. Set the environment variables listed in `.env.example`. `CRON_SECRET` is not used.
4. Connect a **private** Vercel Blob store.
5. Check that Vercel Schedules is enabled for the team. It is in beta, and a deployment containing
   `schedules` fails without it. `vercel.json` runs housekeeping every 15 minutes: it matches unconfirmed
   payments, ends expired holds, retries refunds and sends queued email.
6. Deploy a preview against a Neon branch of the database, migrate that branch, and try it.
7. Apply the migration to production: `DATABASE_URL=<production> npm run db:migrate`. The version live
   today keeps working after it, because it only adds to the schema.
8. Deploy to production.
9. In Razorpay, add the webhook `https://<domain>/api/payments/webhook` for `payment.captured`,
   `payment.failed`, `refund.processed` and `refund.failed`.
10. Open `/api/health`, then Admin › Settings and launch.

## Going back

Use Vercel's instant rollback. The old version runs against the new database, so leave the migration in
place. To reverse the migration itself, see [DATABASE_MIGRATIONS.md](DATABASE_MIGRATIONS.md).
