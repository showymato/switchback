# Handoff — 13 December 2026

Branch: `goibex-phase-1`. Everything below is committed and pushed. **None of it is live yet.**

## What changed

1. `7c2cb4b` Route fixes: expired sessions, wrong-role visits, cancelling unpaid bookings, payment
   retry, short-rental errors, blank partner form fields, malformed ids, admin role checks on every
   admin page, 404 and error pages.
2. `c3b589f` Himachal coverage: 23 towns in 12 districts (`src/lib/himachal.ts`), a town on each pickup
   location, town search/filter/map, partner sign-up from any town, homepage destinations section.

## To go live, in this order

1. Run `npm run db:migrate` against the production database. It applies `0002_pickup_town`, which adds
   `pickup_locations.town` (existing rows become "Manali"). The new code fails without it, including
   on Vercel previews that use the production database.
2. `npx vercel deploy --prod`
3. Open `/`, `/vehicles?town=Manali`, `/vehicles?town=Shimla`, `/radar` and log in once.

## What was tested

- Route fixes: build, 22 automated tests, and a browser crawl of every route as visitor, customer,
  partner and admin passed.
- Himachal version: type-check, lint and a Vercel preview build passed. A browser run of the full
  customer/partner/admin journey passed 22 of 23 steps.
- The failed step: the admin page showed the error screen once after approving a vehicle (the approval
  saved). It then worked 16 of 16 times without the test's request interception, so the test setup is
  the likely cause, but this is not proven.
- Not done: the automated tests and the full route crawl have not been run on the Himachal version. A
  clean rerun of the journey was stopped part-way.

## Still open

- **Security:** the README publishes demo passwords, the GitHub repo is public, and the seeded admin
  login worked on a copy of the live database. Change the admin, partner and customer demo passwords.
- Next.js 16.4.3 has published security advisories; `npm audit` lists them.
- Only Manali has vehicles. Other towns say "No vehicles yet" until a partner there is approved.
- Payments are still in test mode.
- On this computer the router's DNS refuses `neon.tech`, so the local site and `db:migrate` cannot reach
  the database. Setting the PC's DNS to 8.8.8.8 or 1.1.1.1 should fix it.
- The Neon branch `claude-route-testing` (project `switchback-manali`) holds only test data and can be
  deleted. The two newest Vercel previews from this work use it.
