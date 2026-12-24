# Backup and recovery

Nothing here has been set up or rehearsed yet. Do both before launch.

## Database

- Neon can restore to an earlier moment within the project's history window. Check how long that is on the
  current plan and set it to at least 7 days.
- Before every migration, create a Neon branch or snapshot named with the date.
- Once a week, save a copy outside Neon: `pg_dump --format=custom "$DATABASE_URL" > goibex-<date>.dump`. It
  holds personal data, so keep it encrypted and delete old copies on schedule.

## Files

Vercel Blob has no point-in-time restore. Copy the `private/` files weekly. They include licences and
inspection photos needed as evidence.

## Rehearsal, every quarter

1. Restore the database to a new branch.
2. Point a preview deployment at it.
3. Check a recent booking, its payment, its deposit and its inspection photos.
4. Write down how long it took.

## If money and bookings disagree

Razorpay is the record of what was paid. In Admin › Payments, choose "Check unfinished payments", then deal
with anything marked for review.
