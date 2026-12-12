/** Mirrors VehicleCard's exact geometry so nothing jumps when results stream in. */
export function CardSkeleton() {
  return (
    <div aria-hidden>
      <div className="goibex-skeleton aspect-[4/3] rounded-[8px]" />
      <div className="goibex-skeleton mt-4 h-5 w-3/5 rounded" />
      <div className="goibex-skeleton mt-2.5 h-3.5 w-4/5 rounded" />
      <div className="goibex-skeleton mt-3 h-3 w-2/3 rounded" />
      <div className="mt-3.5 flex justify-between border-t border-asphalt/10 pt-3">
        <div className="goibex-skeleton h-6 w-24 rounded" />
        <div className="goibex-skeleton h-6 w-16 rounded" />
      </div>
    </div>
  );
}

export function ResultsSkeleton() {
  return (
    <div className="mx-auto max-w-[1400px] px-4 pb-24 pt-8 sm:px-6 lg:px-10 lg:pt-10" role="status" aria-label="Loading vehicles">
      <div className="goibex-skeleton h-3 w-40 rounded" />
      <div className="goibex-skeleton mt-3 h-12 w-80 max-w-full rounded" />
      <div className="goibex-skeleton mt-8 h-[58px] rounded-[10px]" />
      <div className="mt-6 flex gap-2">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="goibex-skeleton h-10 w-28 rounded-[6px]" />
        ))}
      </div>
      <div className="mt-6 grid grid-cols-1 gap-10 lg:grid-cols-[260px_1fr]">
        <div className="hidden space-y-6 lg:block">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="goibex-skeleton h-20 rounded-[6px]" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-x-6 gap-y-10 border-t border-asphalt/10 pt-6 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <CardSkeleton key={i} />
          ))}
        </div>
      </div>
      <span className="sr-only">Loading vehicles…</span>
    </div>
  );
}
