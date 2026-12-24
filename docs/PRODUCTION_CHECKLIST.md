# Production checklist

Updated 24 December 2026. What still blocks launch is in [LAUNCH_READINESS.md](LAUNCH_READINESS.md), and test
details are in [QA_REPORT.md](QA_REPORT.md).

- **Tested**: implemented and tested on a local database, in automated tests or a browser.
- **Built**: implemented and its page loads without errors, but the action itself hasn't been tested end to end.
- **Needs outside check**: implemented, but it depends on a service that wasn't available here.
- **Partial**: some of what was asked is missing.
- **Not built**.

## Travellers

| Feature | Status | Notes |
|---|---|---|
| Home page, navigation, footer | Tested | Counts come from real listings |
| Search, filters, sorting, shareable addresses | Built | Date rules and address handling are tested. Not every filter is |
| Radar map | Tested | Loads, and recovers when the map provider fails |
| Vehicle page and gallery | Tested | With generated test photos. Swipe and zoom weren't tried |
| Saved and compared vehicles | Partial | Saved in the browser, so they don't follow an account |
| Towns without vehicles: notify me, request | Built | |
| Sign up, log in, reset password, verify email | Built | Log in is tested. The email links need a mail service |
| One-time password, Google sign-in | Not built | Needs provider accounts |
| Booking with a 15-minute hold | Tested | Two people can't book the same time |
| Price rules | Tested | Thar for two days: ₹7,600 + ₹20,000 = ₹27,600, or ₹28,100 with delivery |
| Accepting policies, with stored versions | Tested | Starts unticked. The stored version wasn't inspected separately |
| Cancelling and refund amounts | Tested | Exact 24-hour and 6-hour limits |
| Changing dates or extending | Not built | Handled through support |
| Active trip, rental pass, receipts | Built | Printed from the browser. No PDF files |
| Deposit tracker and disputing deductions | Tested | |
| Reviews | Built | Only after a completed rental |
| Support requests | Tested | |
| Privacy choices and deletion requests | Built | |

## Partners

| Feature | Status | Notes |
|---|---|---|
| Application, documents, approval | Tested | |
| Vehicles: add, submit, pause | Tested | Editing and archiving are built, not tested |
| Listing photos: upload, choose cover | Tested | Replacing and removing are built, not tested |
| Calendar and blocking dates | Tested | Blocks stop bookings |
| Handover and return with photos | Tested | |
| Deductions with evidence | Tested | |
| Earnings and statements | Built | |
| Staff roles | Built | |
| Seasonal prices, coupons, gaps between bookings | Not built | |

## Admin

| Feature | Status | Notes |
|---|---|---|
| Queues, bookings, audit log | Built | |
| Partner, vehicle and document review | Tested | Approving is tested. Rejecting and suspending aren't |
| Deposit decisions | Tested | |
| Payments to check, refunds, payouts | Built | The refund rules underneath are tested |
| Support | Tested | Internal notes stay hidden |
| Reviews, users, town requests | Built | |
| Policy versions and approval | Built | |
| Business details and launch checks | Built | Production mode is tested to stay closed |
| Two-step login for admins | Not built | |

## Platform

| Feature | Status | Notes |
|---|---|---|
| Razorpay orders, payments, webhooks, refunds | Needs outside check | Tested with made-up replies only |
| Private file storage | Needs outside check | Access rules tested with local storage |
| Email | Needs outside check | |
| SMS and WhatsApp | Not built | |
| Housekeeping every 15 minutes | Needs outside check | Needs Vercel Schedules |
| Security headers, sign-in limits | Tested | No independent security test |
| 18 policy drafts | Needs outside check | A lawyer must review them |
| Search engine details, sitemap, town pages | Built | |
| Field Guide | Tested | Six guides |
| Trip planner | Not built | |
| Anonymous usage counts | Tested | No personal data |
| Backups | Not built | Steps are written, not set up |
