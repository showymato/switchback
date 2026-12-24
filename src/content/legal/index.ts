import { CUSTOMER_POLICIES } from "./customer";
import { PLATFORM_POLICIES } from "./platform";
import { TERMS_BODY } from "./terms";
import { PRIVACY_BODY } from "./privacy";

/**
 * First drafts of every policy, in a small markdown subset (## headings, paragraphs, - lists,
 * [text](/link)). These describe what the software does today. They have NOT been approved by a
 * lawyer: LEGAL_REVIEW.md lists what one must settle. Approved versions live in the database and
 * replace the draft on the page; editing a draft here never changes an approved version.
 *
 * {{tokens}} are filled from Admin › Settings. A missing value is shown as missing, never guessed.
 */
export interface PolicyDraft {
  slug: string;
  title: string;
  summary: string;
  body: string;
  related: string[];
}

export const POLICIES: PolicyDraft[] = [
  {
    slug: "terms",
    title: "Terms and conditions",
    summary: "The agreement between you and GOibex when you use the site or book a vehicle.",
    body: TERMS_BODY,
    related: ["rental-agreement", "cancellation-policy", "security-deposit-policy", "privacy"],
  },
  {
    slug: "privacy",
    title: "Privacy policy",
    summary: "What we collect, why, who sees it and how to ask for it to be corrected or deleted.",
    body: PRIVACY_BODY,
    related: ["cookie-policy", "grievance-redressal", "terms"],
  },
  ...CUSTOMER_POLICIES,
  ...PLATFORM_POLICIES,
];

export const POLICY_BY_SLUG: Record<string, PolicyDraft> = Object.fromEntries(POLICIES.map((p) => [p.slug, p]));

/** Bookings cannot open in production until each of these has an approved version. */
export const MANDATORY_POLICIES = [
  "terms",
  "privacy",
  "cancellation-policy",
  "refund-policy",
  "security-deposit-policy",
  "rental-requirements",
  "rental-agreement",
  "vehicle-damage-policy",
  "insurance-policy",
  "late-return-policy",
  "fuel-and-mileage-policy",
  "partner-terms",
  "grievance-redressal",
];

export const CHECKOUT_POLICIES = [
  "terms",
  "rental-agreement",
  "cancellation-policy",
  "refund-policy",
  "security-deposit-policy",
  "vehicle-damage-policy",
  "late-return-policy",
  "fuel-and-mileage-policy",
  "privacy",
];

export const SIGNUP_POLICIES = ["terms", "privacy"];
export const PARTNER_POLICIES = ["partner-terms", "privacy"];
