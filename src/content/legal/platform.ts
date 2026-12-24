import type { PolicyDraft } from "./index";

export const PLATFORM_POLICIES: PolicyDraft[] = [
  {
    slug: "partner-terms",
    title: "Partner terms",
    summary: "The agreement between GOibex and rental businesses that list vehicles.",
    related: ["rental-agreement", "security-deposit-policy", "community-guidelines"],
    body: `
## Who can be a partner

You must run a lawful vehicle rental business and hold every licence, registration, permit and insurance policy it needs. You must have the right to rent out each vehicle you list.

## Verification

You give us accurate business and vehicle documents and keep them in date. We review them before your business or a vehicle is approved. Our review doesn't replace your own legal duties, and we can ask for more or suspend a listing if something expires or looks wrong.

## Listings

Photos must show the actual vehicle. Prices, deposit, kilometre limits, fuel terms, late fees and restrictions must be complete and true. You can't ask customers for charges that weren't shown before they booked.

## Your calendar

Keep availability current. Block the dates of rentals you take outside GOibex and of maintenance. A confirmed booking is a commitment.

## Handover and return

Provide a clean, roadworthy vehicle with its documents. Check the driver's licence. Complete the pickup and return inspections with photos while the customer is present. Don't keep a customer's original identity documents.

## If you can't fulfil a booking

Cancel it on GOibex straight away. The customer is refunded in full and your earnings for it are reversed. Repeated cancellations can lead to suspension.

## Deposits and deductions

Deposits are held for the customer and are not your income. You can propose a deduction only for a real loss, with evidence, up to the amount of the deposit. If the customer disputes it, GOibex decides after reviewing both inspections.

## Commission and payouts

The commission that applies to your business is shown in your partner account. It is taken from each booking's rental and delivery charge. Your account shows every credit and debit. Payouts are recorded with a reference when they are made.

## Tax

You are responsible for your own taxes and invoices. Tax duties that fall on GOibex as a marketplace are handled separately.

## Customer data

Use customer details only to provide the rental and meet legal duties. Don't use them for marketing or pass them on. Tell us straight away if they are lost or exposed.

## Staff

You are responsible for the people you give access to. Give each person only the role they need and remove them when they leave.

## Reviews

You can reply to a review and report one that breaks the [community guidelines](/community-guidelines). You can't offer anything in return for changing it.

## Suspension and leaving

We can suspend a partner or vehicle for safety, fraud, expired documents or serious breach, and will say why. You can leave once confirmed bookings, returns, disputes and balances are settled.

## Responsibility

You are responsible for the condition of your vehicles and for your legal duties to customers. Limits of liability, indemnity, governing law and dispute resolution need to be settled in legal review before this agreement is final.
`,
  },
  {
    slug: "community-guidelines",
    title: "Community guidelines",
    summary: "How we expect customers and partners to treat each other, and how reviews work.",
    related: ["terms", "safety", "grievance-redressal"],
    body: `
## Be fair and honest

Use your real details, describe vehicles and events truthfully, and turn up when you say you will.

## No discrimination or harassment

Don't refuse, insult or threaten anyone because of who they are. Don't contact people for anything other than the rental.

## Respect the mountains

Stay on permitted roads, take your rubbish home, keep noise down in villages and give way to animals and emergency vehicles.

## Reviews

Only a customer who completed a rental can review it, once per booking. Write about your own experience. Don't include phone numbers, addresses, threats, hate or anything you know to be untrue. Partners can reply once.

We don't remove a review for being critical. We hide reviews that break these rules and record why.

## Reporting

Use the report link on a listing or review, or contact support. We may remove content, suspend an account or, where needed, pass information to the authorities.
`,
  },
  {
    slug: "cookie-policy",
    title: "Cookie policy",
    summary: "The few cookies and browser storage items GOibex uses.",
    related: ["privacy"],
    body: `
## What we use

- A sign-in cookie, which keeps you signed in and can't be read by scripts on the page. It ends when you sign out or it expires.
- Browser storage for vehicles you saved, compared or viewed recently. It stays on your device and you can clear it in your browser.
- A theme preference, if you change it.

These are needed for features you ask for.

## What we don't use

We don't use advertising cookies or sell browsing data. Our visit counts hold no name, account, device or IP address.

## Other services

The map loads tiles from an outside map provider, which receives your IP address as any website would. When you pay, our payment provider opens its own secure window and may set its own cookies for security and fraud prevention.

## Your choices

You can block or delete cookies in your browser. You can't stay signed in without the sign-in cookie.
`,
  },
  {
    slug: "disclaimer",
    title: "Disclaimer",
    summary: "The limits of the information on GOibex.",
    related: ["terms", "safety", "insurance-policy"],
    body: `
## Marketplace

Vehicles are owned or operated by independent rental partners. GOibex provides the booking service.

## Verification

"Verified" means that we reviewed the documents and details a partner gave us. It isn't a guarantee of safety, quality or conduct, and it isn't an inspection before every rental.

## Travel information

The Field Guide and map are for general planning. Roads, weather, permits and opening times change. Check with local authorities before you travel.

## Location

Map positions come from details the partner entered. Follow the pickup address and instructions on your booking.

## Not professional advice

Nothing on this site is legal, insurance, medical or mechanical advice.

## Your legal rights

Nothing here removes rights that the law gives you and that can't be excluded.
`,
  },
  {
    slug: "grievance-redressal",
    title: "Grievance redressal",
    summary: "Who to contact when support hasn't solved your problem.",
    related: ["refund-policy", "privacy", "terms"],
    body: `
## Start with support

Open a request from your [account](/account/support) and choose your booking. This puts the booking record in front of the person helping you.

## Grievance officer

- Name: {{grievanceName}}
- Designation: {{grievanceDesignation}}
- Email: {{grievanceEmail}}
- Phone: {{grievancePhone}}

## What to include

Your name, booking reference, what happened, what you've already tried and what you would like us to do. Attach photos or documents if they help.

## What happens next

We acknowledge a grievance within 48 hours of receiving it and aim to resolve it within one month. If we need more from you, we'll say what and why.

## Privacy grievances

Use the same contact for questions about your personal data, or to ask for it to be corrected or deleted.

## Other options

You can also use the National Consumer Helpline or any consumer forum or authority the law makes available to you. You don't need our permission to do that.
`,
  },
  {
    slug: "safety",
    title: "Safety",
    summary: "What we check, what we don't, and how to travel safely in the mountains.",
    related: ["rental-requirements", "insurance-policy", "community-guidelines"],
    body: `
## In an emergency

Call 112. GOibex is not an emergency service and support is not open around the clock.

## What verification covers

Before a partner or vehicle is approved, an admin reviews the details and documents supplied. It isn't an independent inspection of the vehicle before every rental, and it doesn't guarantee safety.

## Before you set off

- Test the brakes, lights, indicators and horn. Look at the tyres and mirrors.
- Wear a helmet that fits, or a seat belt.
- Ask what to do and who to call if the vehicle breaks down.
- Refuse a vehicle that feels unsafe.

## On mountain roads

- Check weather, road and permit updates on the day.
- Start early, avoid driving in the dark, and expect ice, water and rockfall.
- Use low gears downhill instead of riding the brakes.
- Fill up before remote stretches, and tell someone your route. Mobile signal can be missing for hours.
- Give your body time to adjust to altitude. Go down and get medical help if you feel seriously unwell.

## If something goes wrong

Get to a safe place, call for help, then contact the partner. Take photos when it is safe, and report the incident from your booking page.

## Report a concern

Use the report link on a listing, or contact support. We can pause a listing while we look into it.
`,
  },
];
