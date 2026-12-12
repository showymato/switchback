import type { Metadata } from "next";
import { StaticPage } from "@/components/site/StaticPage";

export const metadata: Metadata = { title: "About" };

export default function AboutPage() {
  return (
    <StaticPage title="About GOibex">
      <p>
        GOibex is a booking marketplace for vehicle rentals across Himachal Pradesh — motorcycles,
        scooters, self-drive cars, and self-drive SUVs. We don&apos;t own or operate any vehicles ourselves; every
        listing belongs to an independent, verified rental partner. GOibex provides the booking, payment,
        availability, and dispute-handling layer that connects travellers with those partners.
      </p>
      <p>
        We started in Manali and now accept rental partners from every district of Himachal Pradesh, from Shimla and
        Dharamshala to Spiti and Kinnaur. A town opens once a partner there passes our review, and each town shows
        exactly how many vehicles are ready to book.
      </p>
      <h2>What we optimise for</h2>
      <ul>
        <li>Prices and terms that don&apos;t change between the listing and the receipt.</li>
        <li>A real server-side booking system — no double-booked vehicles, no bookings marked &quot;paid&quot; on a hunch.</li>
        <li>A documented process when something goes wrong, not just a contact form.</li>
      </ul>
    </StaticPage>
  );
}
