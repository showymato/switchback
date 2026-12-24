import type { Metadata } from "next";
import Link from "next/link";
import { StaticPage } from "@/components/site/StaticPage";

export const metadata: Metadata = { title: "How reviews work", description: "Who can review a vehicle on GOibex, and what we remove.", alternates: { canonical: "/how-reviews-work" } };

export default function HowReviewsWorkPage() {
  return (
    <StaticPage title="How reviews work">
      <section>
        <h2>Who can write one</h2>
        <p>Only a traveller whose rental is complete, once per booking. Partners can’t review themselves, and we don’t pay for reviews.</p>
      </section>
      <section>
        <h2>What you see</h2>
        <p>The average of every published review for that vehicle. We show a first name, never contact details. A vehicle with no reviews says so.</p>
      </section>
      <section>
        <h2>Partner replies</h2>
        <p>A partner can reply once in public. They can’t edit or remove your review.</p>
      </section>
      <section>
        <h2>What we remove</h2>
        <ul>
          <li>Private details, such as phone numbers</li>
          <li>Threats, hate or harassment</li>
          <li>Reviews that aren’t about the rental</li>
        </ul>
        <p>We don’t remove a review for being negative. See the <Link href="/community-guidelines">community guidelines</Link>.</p>
      </section>
    </StaticPage>
  );
}
