# Integrations

| Service | Used for | Without it | Tested against the real service? |
|---|---|---|---|
| Neon Postgres | All data | The site doesn't run | Not this version. Tests used a local Postgres |
| Razorpay | Payments and refunds | Simulated payments outside production; no payments in production | **No.** No keys were available |
| Vercel Blob (private) | Photos and documents | Local folder outside production; uploads refused in production | **No** |
| Resend | Email | Messages are recorded in the app only | **No** |
| Vercel Schedules | Housekeeping | Expired holds and refund retries wait for other activity | **No** |
| OpenFreeMap, AWS terrain tiles | Radar map | The page offers a retry and keeps the vehicle list | Yes, in a browser |

## Before taking money

1. Put `rzp_test_` keys on a preview deployment.
2. Pay successfully, fail a payment, and close the window midway.
3. Pay, then close the tab before returning to the site. The webhook should still confirm the booking.
4. Cancel, and check the refund in the Razorpay dashboard.
5. Repeat one small live payment and refund before opening bookings.

GOibex creates ordinary orders on its own merchant account. It does not split payments between partners
(Razorpay Route). Holding traveller money and paying partners later needs advice first: see
[LEGAL_REVIEW.md](LEGAL_REVIEW.md).

## Not built

SMS, WhatsApp, one-time-password login and Google sign-in. Each needs an account with a provider.
