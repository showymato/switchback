import type { Metadata } from "next";
import { StaticPage } from "@/components/site/StaticPage";

export const metadata: Metadata = { title: "About" };

export default function AboutPage() {
  return (
    <StaticPage title="About GOibex">
      <p>
        GOibex is a booking marketplace for vehicle rentals in Himachal Pradesh: motorcycles,
        scooters, self-drive cars and SUVs. We don&apos;t own or operate any vehicles ourselves; every
        listing belongs to an independent, verified rental partner. GOibex provides the booking, payment,
        availability, and dispute-handling layer that connects travellers with those partners.
      </p>
      <p>
        We are starting in Manali and take applications from rental businesses anywhere in Himachal Pradesh. A town
        opens once a partner there passes our review, and search shows how many vehicles each town has today.
      </p>
      <h2>What we optimise for</h2>
      <ul>
        <li>Prices and terms that don&apos;t change between the listing and the receipt.</li>
        <li>One calendar per vehicle, so the same dates can&apos;t be sold twice.</li>
        <li>Photos and readings at pickup and return, so a disagreement starts from the same facts.</li>
      </ul>
    </StaticPage>
  );
}
