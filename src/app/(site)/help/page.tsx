import type { Metadata } from "next";
import Link from "next/link";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { StaticPage } from "@/components/site/StaticPage";

export const metadata: Metadata = { title: "Help centre" };

export default function HelpPage() {
  return (
    <StaticPage title="Help centre">
      <Accordion>
        <AccordionItem value="booking-status">
          <AccordionTrigger>Where do I see my booking status?</AccordionTrigger>
          <AccordionContent>
            In <Link href="/account/bookings">My bookings</Link>. Each booking shows its current status and a full
            history of status changes, including who made each change.
          </AccordionContent>
        </AccordionItem>
        <AccordionItem value="payment-pending">
          <AccordionTrigger>My payment says pending or failed. What now?</AccordionTrigger>
          <AccordionContent>
            Open the booking from your account. If the hold hasn&apos;t expired, you can retry payment from the same
            checkout page. If the hold expired, you&apos;ll need to search again for the same dates.
          </AccordionContent>
        </AccordionItem>
        <AccordionItem value="refund-time">
          <AccordionTrigger>How long do refunds take?</AccordionTrigger>
          <AccordionContent>
            Once approved, refunds are issued through the original payment method. Processing time after that
            depends on your bank or card issuer. You can track status on the booking&apos;s detail page.
          </AccordionContent>
        </AccordionItem>
        <AccordionItem value="dispute">
          <AccordionTrigger>I disagree with an additional charge. What do I do?</AccordionTrigger>
          <AccordionContent>
            Open the booking. Each charge shows its evidence, and you can accept or dispute it. We review both sides
            before anything is taken from your deposit.
          </AccordionContent>
        </AccordionItem>
        <AccordionItem value="other">
          <AccordionTrigger>My question isn’t here</AccordionTrigger>
          <AccordionContent>
            Send a request from <Link href="/account/support">your account</Link>, or see <Link href="/contact">contact</Link>. The{" "}
            <Link href="/legal">policies</Link> cover deposits, damage, late returns and insurance in full.
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </StaticPage>
  );
}
