# GOibex

A marketplace for renting motorcycles, scooters, cars and 4×4s from verified local partners in Himachal
Pradesh, starting in Manali. Travellers search, book and pay. Partners manage vehicles, handovers and
returns. Admins check partners, listings, refunds and deposits.

Built with Next.js 16, Postgres through Drizzle, Tailwind and Base UI, and Razorpay.

```bash
npm install && cp .env.example .env.local
npm run db:migrate && npm run db:seed && npm run dev
```

| Read | For |
|---|---|
| [SETUP](docs/SETUP.md) | Running and testing it |
| [LAUNCH_READINESS](docs/LAUNCH_READINESS.md) | What still blocks launch |
| [PRODUCTION_CHECKLIST](docs/PRODUCTION_CHECKLIST.md) | Status of each feature |
| [DEPLOYMENT](docs/DEPLOYMENT.md) | Releasing, and what changes on the live site |
| [INTEGRATIONS](docs/INTEGRATIONS.md) | Razorpay, storage, email and maps |
| [DATABASE_MIGRATIONS](docs/DATABASE_MIGRATIONS.md), [BACKUP_AND_RECOVERY](docs/BACKUP_AND_RECOVERY.md) | Data |
| [LEGAL_REVIEW](docs/LEGAL_REVIEW.md) | Open legal questions |
| [ADMIN](docs/ADMIN_GUIDE.md), [PARTNER](docs/PARTNER_GUIDE.md), [SUPPORT](docs/CUSTOMER_SUPPORT_GUIDE.md) guides | Daily work |
| [QA_REPORT](docs/QA_REPORT.md) | What was tested, and what wasn't |

Internal names such as the package and session cookie still say "switchback", the earlier brand.

## Architecture notes

- **Money** is stored as integer paise everywhere (`*_paise` columns), never floats.
- **Timezone**: the business operates in `Asia/Kolkata` (no DST), handled with a fixed +05:30
  offset rather than a timezone library — see `src/lib/format.ts` and the IST-parsing comments in
  `src/lib/search.ts`.
- **Booking state machine**: `src/server/services/bookingStateMachine.ts` is the only place
  `bookings.status` is allowed to change from application code; it enforces the transition table
  and writes an immutable `booking_status_events` row for every change. Admins can force an
  off-table transition, but only with a reason, which gets logged as "admin override".
- **Pricing** is computed once, server-side, in `src/server/services/pricing.ts`, and snapshotted
  into `booking_price_snapshots` at hold-creation time — a later edit to a vehicle's price never
  changes an existing booking's agreed total.
- **Authorization**: `src/lib/auth.ts#requireRole()` is called at the top of every protected
  Server Action and page — not just gated by `src/proxy.ts`, which only does a coarse
  cookie-presence redirect before a protected page renders (see the comment in `proxy.ts` for why
  that's intentionally not the real security boundary).
