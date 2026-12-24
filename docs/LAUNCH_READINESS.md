# Launch readiness

**Not ready to take bookings.** The software blocks them on the live site until the first group is done.
Admin › Settings and launch shows the current state.

## Only the business can supply

- [ ] Legal name, registered address, support email, phone and hours
- [ ] Grievance officer
- [ ] Lawyer's review and approval of 13 policies: [LEGAL_REVIEW.md](LEGAL_REVIEW.md)
- [ ] Advice on holding traveller money, and on GST
- [ ] Razorpay account activated for live payments
- [ ] At least one verified partner with real vehicles, photos and documents

## Technical

- [ ] Private Blob store, Resend with a verified domain, and Vercel Schedules enabled
- [ ] Node 24 set in Vercel
- [ ] Migration 0003 applied to production after a backup
- [ ] Razorpay test payments and refunds completed on a preview: [INTEGRATIONS.md](INTEGRATIONS.md)
- [ ] Backup restored once as a rehearsal
- [ ] Security test by someone who didn't build the site
- [ ] Real phones tried in Manali on a mobile connection

## Last step

A super admin ticks "Open bookings on the live site". The box can't be saved while a required item is missing.
