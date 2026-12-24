import { getBookingGate } from "@/server/services/readiness";

/** Shown while people can look around but not reserve or pay. */
export async function PrelaunchNotice({ className = "" }: { className?: string }) {
  const { prelaunch } = await getBookingGate();
  if (!prelaunch) return null;
  return (
    <p role="status" className={`rounded-[8px] bg-expedition/10 px-5 py-4 text-[15px] text-asphalt ${className}`}>
      Bookings aren’t open yet. Look around, save what you like, and open a town to ask us to email you.
    </p>
  );
}
