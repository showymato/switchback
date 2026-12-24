> Kept for history. See [PRODUCTION_CHECKLIST.md](PRODUCTION_CHECKLIST.md) for the current state.

# Handoff — 13 December 2026

Branch: `goibex-phase-1`. **Live** at https://switchback-ashy.vercel.app, with migration `0002_pickup_town` applied.

## What changed

1. `7c2cb4b` Route fixes: expired sessions, wrong-role visits, cancelling unpaid bookings, payment
   retry, short-rental errors, blank partner form fields, malformed ids, admin role checks on every
   admin page, 404 and error pages.
2. `c3b589f` Himachal coverage: 23 towns in 12 districts (`src/lib/himachal.ts`), a town on each pickup
   location, town search/filter/map, partner sign-up from any town, homepage destinations section.

## What was tested

On the Himachal version, against a copy of the database: 22 automated tests, all 23 steps of the
customer/partner/admin journey, and a crawl of every route as visitor, customer, partner and admin. All
passed. Public pages and login redirects were then checked on the live site.

## Still open

- Demo and admin passwords were replaced on 13 December 2026 and old sessions ended. The new ones are in
  `.env.local` (`ADMIN_BOOTSTRAP_PASSWORD`, `DEMO_ACCOUNT_PASSWORD`), which is not in Git.
- Next.js 16.4.3 has published security advisories; `npm audit` lists them.
- Only Manali has vehicles. Other towns say "No vehicles yet" until a partner there is approved.
- Payments are still in test mode.
- On this computer the router's DNS refuses `neon.tech`, so the local site and `db:migrate` cannot reach
  the database. Setting the PC's DNS to 8.8.8.8 or 1.1.1.1 should fix it.
- The Neon branch `claude-route-testing` (project `switchback-manali`) holds only test data and can be
  deleted. The two newest Vercel previews from this work use it.
