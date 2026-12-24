import type { PolicyDraft } from "./index";

export const CUSTOMER_POLICIES: PolicyDraft[] = [
  {
    slug: "cancellation-policy",
    title: "Cancellation policy",
    summary: "What you get back, and exactly when that changes.",
    related: ["refund-policy", "security-deposit-policy", "terms"],
    body: `
## If you cancel before pickup

The time that counts is the moment you confirm the cancellation on GOibex, measured against the pickup time on your booking, in Indian Standard Time.

- 24 hours or more before pickup: 100% of the rental and delivery charge is refunded.
- At least 6 hours but less than 24 hours before pickup: 50% of the rental and delivery charge is refunded.
- Less than 6 hours before pickup: the rental and delivery charge is not refunded.

Exactly 24 hours counts as 24 hours or more. Exactly 6 hours counts as at least 6 hours.

Your security deposit is refunded in full in every one of these cases, because you never had the vehicle.

## Your own deadlines

Checkout shows the exact date and time of each deadline before you pay, and your booking page keeps showing them. The terms on your booking are fixed when you book. A later change to this page does not change them.

## If the rental partner cancels

If the partner can't provide the vehicle, you get back everything you paid: rental, delivery and deposit, however close to pickup it is. The same applies if GOibex cancels your booking.

## If the vehicle isn't as described

Don't accept a vehicle that is unsafe or is materially different from the listing. Tell the partner, then report it from your booking page. We review the listing, the pickup photos and both accounts before deciding on a refund.

## If you don't arrive

If you haven't collected the vehicle 2 hours after the pickup time, the partner can mark the booking as a no-show. The rental is then treated like a cancellation less than 6 hours before pickup, and the deposit is refunded in full. If you are running late, call the partner.

## Road closures and weather

Himachal's passes and roads can close with little notice. A closed road does not by itself change the refund above, but contact support before pickup: the partner may agree to move your dates.

## After pickup

A rental that has started can't be cancelled. Returning the vehicle early does not reduce the rental unless the partner agrees. If something is wrong, open a dispute from your booking page.
`,
  },
  {
    slug: "refund-policy",
    title: "Refund policy",
    summary: "How refunds are worked out, sent and tracked.",
    related: ["cancellation-policy", "security-deposit-policy", "grievance-redressal"],
    body: `
## When a refund is due

- You cancel and the [cancellation policy](/cancellation-policy) gives some or all of the rental back.
- The partner or GOibex cancels.
- Your deposit, or the undisputed part of it, is released after return.
- We decide a dispute in your favour.
- A payment reached us but could not be matched to a rental: for example, you paid twice, or paid after your hold ended and the vehicle had gone.

## How it is paid

Refunds go back to the payment method you used, through our payment provider. We can't send them to a different account.

## How long it takes

Your booking page shows whether a refund is queued, sent to the payment provider, completed or failed. Once the provider has processed it, your bank or card issuer decides how soon it appears in your account. We don't promise a date we don't control.

## If a refund fails

We see failed refunds and send them again. A retry can't pay you twice. If your account has been closed, contact support.

## Partial refunds

Where only part is refunded, your booking page shows how the amount was worked out.

## If you disagree

Reply from your booking page or open a support request. If you're still not satisfied, use the [grievance process](/grievance-redressal).
`,
  },
  {
    slug: "security-deposit-policy",
    title: "Security deposit policy",
    summary: "What the deposit covers, what can be deducted and how to challenge it.",
    related: ["vehicle-damage-policy", "refund-policy", "fuel-and-mileage-policy", "late-return-policy"],
    body: `
## What it is

The deposit is a refundable amount paid with your booking. It is shown separately from the rental on the listing, at checkout and on your booking. It is not a fee.

## When it comes back

After you return the vehicle, the partner completes a return inspection. If nothing is claimed, the full deposit is queued for refund. If something is claimed, the part nobody disputes is queued straight away, and only the claimed amount waits.

## What can be deducted

- New damage that was not recorded at pickup
- Missing accessories or documents
- Fuel below the agreed level
- Kilometres over the included allowance, at the rate on your booking
- Late return, at the rate on your booking
- Cleaning beyond normal use
- Traffic fines incurred during your rental

Normal wear and damage recorded at pickup can't be charged to you.

## Evidence

The partner must describe each deduction. Photos are required for damage, missing items, cleaning, fuel, fines and anything else that isn't calculated from the inspection record. Extra kilometres and late return are calculated by GOibex from the recorded odometer and return time.

## Your right to respond

You see each proposed deduction with its evidence and can accept or dispute it. If you dispute it, a GOibex reviewer compares the pickup and return records, and can approve all, part or none of the amount. The decision and the reason appear on your booking.

## Limit

Deductions made through GOibex can't be more than the deposit. The [damage policy](/vehicle-damage-policy) explains what happens if a loss is larger.
`,
  },
  {
    slug: "rental-requirements",
    title: "Rental requirements",
    summary: "What you need before a partner can hand you the keys.",
    related: ["rental-agreement", "insurance-policy", "safety"],
    body: `
## Driving licence

You need a valid driving licence that covers the type of vehicle you booked. Bring the original, or a digital version the authorities accept. A learner's licence is not enough. If your licence was issued outside India, check before booking that it is valid for driving here and bring your International Driving Permit if you need one.

## Age and experience

Each listing shows the minimum age and driving experience the partner asks for. If the listing says "not stated", ask before you book.

## Identity

The partner may ask to see photo identification. You can choose which valid document to show. Aadhaar is not compulsory on GOibex. Partners must not keep your original documents as security.

## The driver

The person named as driver on the booking must be the one who collects and drives the vehicle. Ask the partner to add another driver before anyone else drives.

## Permits and routes

Some areas and passes in Himachal Pradesh need permits, have vehicle limits or close at short notice. Check with the local administration before you travel. The listing shows any route restriction set by the partner. GOibex can't promise that a road is open.

## At pickup

Allow time to look around the vehicle, check the lights and brakes, and agree the photos, fuel level and odometer reading. Helmets are required for riders and passengers on motorcycles and scooters.

## When a partner can refuse

A partner can refuse to hand over the vehicle if the driver has no valid licence, doesn't meet the requirements on the listing, or appears to be under the influence of alcohol or drugs. This is treated as a cancellation at that time.
`,
  },
  {
    slug: "rental-agreement",
    title: "Rental agreement",
    summary: "The terms between you and the rental partner for the vehicle itself.",
    related: ["vehicle-damage-policy", "insurance-policy", "late-return-policy", "fuel-and-mileage-policy"],
    body: `
## Who this is between

This agreement is between you, the customer, and the rental partner named on your booking. The partner owns or operates the vehicle and is responsible for providing it. GOibex runs the booking service and is not the owner or operator of the vehicle.

## What makes up the agreement

It consists of these terms, the vehicle, dates, price and rental conditions recorded on your booking, and the pickup and return inspection records.

## The partner agrees to

- provide the booked vehicle in a roadworthy condition, with its legally required documents
- show you its condition and explain its controls
- record its condition with you at pickup and return
- tell you how to get help if it breaks down

If the booked vehicle isn't available, the partner may offer another. You are free to refuse it and receive a full refund.

## You agree to

- let only the named driver, or a driver the partner has approved, use the vehicle
- follow traffic law, wear a helmet or seat belt, and never drive after drinking or taking drugs
- not use it for racing, towing, sub-letting, carrying paying passengers or anything unlawful
- stay on routes the listing allows
- lock it, and look after its keys and documents
- stop driving and call the partner if a warning light or fault appears
- return it at the agreed place and time, in the condition you received it apart from normal wear

## Fines and tolls

You pay tolls, parking and traffic fines that arise from your use during the rental.

## Breakdown

Call the partner. Faults from normal use are the partner's responsibility. Don't authorise repairs without the partner's agreement, and keep receipts for any they approve.

## Accident or theft

Get to safety and call the emergency services on 112 if anyone is hurt. Tell the police where the law requires it, tell the partner as soon as you can, and take photos. Don't agree liability with another driver on the partner's behalf.

## Extending the rental

Ask before your return time. An extension only counts once the partner has agreed and it is recorded on GOibex. The vehicle may already be booked by someone else.

## Ending early

The partner may end the rental and ask for the vehicle back if it is being used dangerously, unlawfully or by an unapproved driver.
`,
  },
  {
    slug: "vehicle-damage-policy",
    title: "Vehicle damage policy",
    summary: "How damage is recorded, priced and decided.",
    related: ["security-deposit-policy", "insurance-policy", "rental-agreement"],
    body: `
## Record it at pickup

The pickup inspection holds photos, the odometer, the fuel level and notes on existing marks. Check it carefully before you acknowledge it. Add a comment if something is missing.

## At return

The partner records the same details again. Damage is only "new" if it is not in the pickup record and is more than normal wear.

## Normal wear

Light marks from ordinary use, stone chips that don't need repair, and gradual tyre or brake wear are normal wear. Bends, cracks, broken parts, tears and deep scratches are not.

## How the amount is set

The partner must show the damage in photos and give the repair cost. The amount should reflect the reasonable cost of repair, not a penalty. You can ask to see an estimate or bill.

## If you disagree

Dispute the deduction from your booking page. The amount stays on hold until a reviewer has compared both inspections.

## If the damage is more than the deposit

GOibex doesn't automatically charge you beyond the deposit. The partner may first need to use the vehicle's insurance. Any claim for more is between you and the partner, under the rental agreement and the law.

## Mechanical faults

You are not responsible for faults that come from age, wear or poor maintenance. You may be responsible for damage caused by misuse, the wrong fuel or driving on after a warning.
`,
  },
  {
    slug: "insurance-policy",
    title: "Insurance information",
    summary: "What vehicle insurance may and may not cover.",
    related: ["vehicle-damage-policy", "rental-agreement", "safety"],
    body: `
## GOibex doesn't sell insurance

We are not an insurer or an insurance broker, and booking through GOibex does not give you an insurance policy.

## The vehicle's own insurance

Partners are responsible for keeping each vehicle insured as the law requires for rental use. Where GOibex asks for an insurance document, we check that it has been supplied and is in date. We don't check every term of the policy and can't tell you that a claim will be paid.

## Ask before you drive

Ask the partner to show you the current certificate, and ask what excess applies and whether you, your passengers and your belongings are covered.

## What is often not covered

Policies commonly exclude driving without a valid licence, driving under the influence, use by someone who isn't permitted, and personal belongings. The policy document decides, not this page.

## If there is a claim

Tell the partner straight away and give them the photos, police report or details they need. Don't admit fault to anyone else involved.

## Your own cover

Consider travel or personal accident insurance, especially for high-altitude trips.
`,
  },
  {
    slug: "late-return-policy",
    title: "Late return policy",
    summary: "What happens if you bring the vehicle back after the agreed time.",
    related: ["rental-agreement", "security-deposit-policy"],
    body: `
## Call first

If you'll be late, call the partner as soon as you know. Someone else may be waiting for the vehicle.

## The charge

If the listing has a late-return rate, it is shown before you book and fixed on your booking. The charge is that hourly rate for each hour or part of an hour after the agreed return time, once 30 minutes have passed. If the booking shows no rate, no automatic late fee applies.

## How it is calculated

GOibex uses the return time recorded in the return inspection. You can dispute it from your booking page.

## If you couldn't avoid it

Tell us if a road closure, accident or breakdown caused the delay, and send what evidence you have. A reviewer can reduce or remove the charge.

## If the vehicle isn't returned

If you don't return the vehicle and can't be reached, the partner may report it to the police.
`,
  },
  {
    slug: "fuel-and-mileage-policy",
    title: "Fuel and mileage policy",
    summary: "Fuel levels, included kilometres and extra-kilometre charges.",
    related: ["security-deposit-policy", "rental-agreement"],
    body: `
## Fuel

Fuel is not included in the rental unless the listing says it is. The fuel level is recorded at pickup and return. Unless the listing says something else, return the vehicle with the level you received. A shortfall can be claimed from the deposit at its actual cost, with a photo of the gauge.

There is no refund for extra fuel left in the vehicle.

## Included kilometres

The listing shows how many kilometres are included for each rental day. The allowance for your booking is that number multiplied by your rental days.

## Extra kilometres

If you go over, the charge is the extra kilometres multiplied by the rate on your booking. GOibex calculates it from the two odometer readings.

## Check the reading

Make sure the odometer reading at pickup is right before you acknowledge the inspection.
`,
  },
];
