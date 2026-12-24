# Database migrations

Files in `drizzle/` run in order with `npm run db:migrate`. Change `src/db/schema/*`, then run
`npm run db:generate`, and read the SQL before applying it.

| Migration | What it does |
|---|---|
| 0000, 0001 | First schema, and the rule that makes overlapping bookings impossible |
| 0002 | Town on each pickup point |
| 0003 | Deposits, policies and acceptances, private files, staff roles, support threads, requests, rate limits and more. Marks the seeded `@switchback.test` partners as demo |

`0001` is written by hand because Drizzle can't express the overlap rule. Keep its status list the same as
`OCCUPYING_STATUSES` in `src/server/services/availability.ts`.

## Reversing 0003

It only adds tables, columns and enum values, creates deposit records for bookings already paid, and sets the
demo mark. The previous version of the site ignores all of it, so the safe way back is to redeploy that
version and **leave the database alone**.

If you must remove it, restore the backup taken just before into a new Neon branch and compare first.
Dropping the new tables destroys deposits, policy acceptances and uploaded-file records, and Postgres can't
remove enum values.
