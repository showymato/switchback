import type { Metadata } from "next";
import Link from "next/link";
import { StaticPage } from "@/components/site/StaticPage";
import { getBusiness } from "@/server/services/settings";

export const metadata: Metadata = { title: "Contact", description: "How to reach GOibex about a booking, a refund, a partner application or your data.", alternates: { canonical: "/contact" } };

export default async function ContactPage() {
  const b = await getBusiness();
  const rows: [string, React.ReactNode][] = [];
  if (b.supportEmail) rows.push(["Email", <a key="e" href={`mailto:${b.supportEmail}`}>{b.supportEmail}</a>]);
  if (b.supportPhone) rows.push(["Phone", <a key="p" href={`tel:${b.supportPhone.replace(/[^+\d]/g, "")}`}>{b.supportPhone}</a>]);
  if (b.whatsappNumber) rows.push(["WhatsApp", <a key="w" href={`https://wa.me/${b.whatsappNumber.replace(/\D/g, "")}`} rel="noopener noreferrer">{b.whatsappNumber}</a>]);
  if (b.supportHours) rows.push(["Hours", b.supportHours]);
  if (b.emergencyPhone) rows.push(["Urgent, during a rental", <a key="u" href={`tel:${b.emergencyPhone.replace(/[^+\d]/g, "")}`}>{b.emergencyPhone}</a>]);
  if (b.operatingAddress) rows.push(["Office", b.operatingAddress]);
  if (b.registeredAddress) rows.push(["Registered address", [b.legalName, b.registeredAddress].filter(Boolean).join(", ")]);

  return (
    <StaticPage title="Contact">
      <section>
        <h2>About a booking</h2>
        <p>
          Start a request from <Link href="/account/support">your account</Link>. It carries your booking details, and you can see every reply in one place.
        </p>
      </section>
      <section>
        <h2>Anything else</h2>
        {rows.length > 0 ? (
          <dl className="mt-4 divide-y divide-asphalt/10 border-y border-asphalt/10">
            {rows.map(([label, value]) => (
              <div key={label} className="grid gap-1 py-3 sm:grid-cols-[200px_1fr]">
                <dt className="text-muted-foreground">{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p>Our public email and phone aren’t set up yet. For now, <Link href="/signup">create an account</Link> and send us a request from there.</p>
        )}
      </section>
      <section>
        <h2>In an emergency</h2>
        <p>Call 112. GOibex isn’t an emergency service, and support isn’t open around the clock.</p>
      </section>
      <section>
        <h2>Other routes</h2>
        <ul>
          <li><Link href="/partner">List your vehicles</Link></li>
          <li><Link href="/grievance-redressal">Raise a grievance</Link></li>
          <li><Link href="/account/privacy">Ask about or delete your data</Link></li>
        </ul>
      </section>
    </StaticPage>
  );
}
