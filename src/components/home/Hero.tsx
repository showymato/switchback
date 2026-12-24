import Image from "next/image";
import { BookingModule, type AreaOption } from "@/components/search/BookingModule";

/**
 * Booking-first hero. The photograph sets the scene; the booking module is the hero.
 * On phones the image is short and the module sits on ivory below it, so the first
 * thing under a thumb is the search, not scenery.
 */
export function Hero({ areas }: { areas: AreaOption[] }) {
  // Said only of towns that have something to rent today.
  const open = [...new Set(areas.filter((a) => a.vehicleCount > 0).map((a) => a.town))];
  const where = open.length === 0 ? "Opening soon in Himachal" : open.length <= 2 ? `Now available in ${open.join(" and ")}` : `Now available in ${open.length} towns`;
  return (
    <section aria-labelledby="hero-title" className="relative -mt-[var(--header-h)] bg-ivory">
      <div className="relative h-[54svh] min-h-[380px] overflow-hidden bg-alpine-deep sm:h-[64svh] lg:h-[86svh] lg:min-h-[640px]">
        <div className="goibex-reveal absolute inset-0">
          <Image
            src="/images/hero-himalaya.jpg"
            alt="An adventure motorcycle parked on a high Himalayan road under bare mountains"
            fill
            priority
            sizes="100vw"
            className="object-cover object-[68%_50%]"
          />
        </div>
        {/* legibility: graded shade, not a gradient wash */}
        <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-asphalt/80 via-asphalt/25 to-asphalt/45 lg:bg-gradient-to-r lg:from-asphalt/75 lg:via-asphalt/25 lg:to-transparent" />
        {/* film grain */}
        <div aria-hidden className="grain absolute inset-0 opacity-60 mix-blend-overlay" />

        <div className="relative mx-auto flex h-full max-w-[1400px] flex-col justify-end px-4 pb-8 sm:px-6 lg:justify-center lg:px-10 lg:pb-40">
          <p className="goibex-fade-up font-mono text-[10.5px] uppercase tracking-[0.2em] text-ivory/75 [animation-delay:200ms]">
            {where}{open.length > 0 && " · Expanding across Himachal"}
          </p>
          <h1 id="hero-title" className="mt-3 font-display text-[clamp(2.9rem,8.4vw,7.4rem)] text-ivory">
            <span className="goibex-line">
              <span className="[animation-delay:120ms]">The mountains</span>
            </span>
            <span className="goibex-line">
              <span className="[animation-delay:240ms]">
                are yours<span className="text-expedition">.</span>
              </span>
            </span>
          </h1>
          <p className="goibex-fade-up mt-4 max-w-[30rem] text-[15.5px] leading-relaxed text-ivory/85 [animation-delay:420ms] sm:text-[17px]">
            Rent motorcycles, scooters, cars and 4×4s from verified local rental partners in Himachal Pradesh.
          </p>
        </div>
      </div>

      <div className="relative mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-10">
        <div className="goibex-fade-up relative z-10 -mt-4 [animation-delay:380ms] sm:-mt-10 lg:-mt-36">
          <BookingModule areas={areas} variant="hero" />
        </div>
      </div>
    </section>
  );
}
