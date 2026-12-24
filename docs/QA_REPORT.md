# Test report

24 December 2026, on Windows with Node 24.24 and a local Postgres. Nothing was run against the live site or
the live database, and no real payment or message was sent.

| Check | Result |
|---|---|
| Lint | Passed |
| Production build, including types | Passed |
| Unit and database tests | 71 passed |
| Browser checks (Chromium) | 226 passed |
| Migrations and demo data on an empty database | Passed |

## What the browser checks cover

- **A rental (14):** failed payment, retry, handover with photos, return, disputed deduction, admin decision,
  deposit refund. Of a ₹20,000 deposit, ₹1,500 was claimed and ₹500 approved, so ₹19,500 went back in two
  refunds.
- **Onboarding (11):** application, documents, photos, approval, a live listing, pausing, support.
- **Pages (164):** 81 pages at phone and desktop width, for visitors, travellers, partners and admins. Each
  loads with no script error, no sideways scroll, one main heading and named controls. Radar is also tested
  with the map provider blocked.
- **Accessibility (28):** 20 pages with axe against WCAG 2.2 A and AA rules, plus five pages at eight widths
  from 320 to 1920.
- **Live mode (9):** no demo vehicles, no simulated payments, bookings closed, nothing private in `/api/health`.

## Load

40 simultaneous page requests all succeeded, half within about 3 seconds, on a busy laptop. That shows nothing
got stuck. It is not a capacity figure.

## Faults these tests found, now fixed

- Success messages disappeared when the form that caused them did, such as after a handover.
- Radar briefly showed the desktop layout on phones and had no main heading there.
- The partner calendar scrolled the whole page sideways on phones.
- The admin menu ran past its box on short screens.
- Pale text on dates, dashboard numbers and orange cards.

## Known vulnerabilities in dependencies

`npm audit` reports 7: four moderate and three high. They are in the migration tool and in a parser inside
`@vercel/schedules`. Neither handles visitor input. The rest were updated.

## Not tested

- Razorpay, Vercel Blob, Resend, Vercel Schedules or Neon with this version
- Real phones, Safari, Firefox, screen readers or slow networks
- Lighthouse scores
- A security test by an independent person
- Actions marked "Built" in [PRODUCTION_CHECKLIST.md](PRODUCTION_CHECKLIST.md)
