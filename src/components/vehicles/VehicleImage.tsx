import { VehiclePlaceholder } from "./VehiclePlaceholder";
import type { VehicleCategory } from "@/db/schema";

// No `fileKey` means no real partner-supplied photo exists yet — show an honest
// illustrated placeholder instead of a stock photo that would misrepresent the vehicle.
export function VehicleImage({
  fileKey,
  category,
  className,
  priority = false,
  caption = true,
}: {
  fileKey?: string | null;
  category: VehicleCategory;
  className?: string;
  priority?: boolean;
  caption?: boolean;
}) {
  if (fileKey) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- partner uploads live on arbitrary storage hosts
      <img
        src={fileKey}
        alt=""
        className={className}
        loading={priority ? "eager" : "lazy"}
        decoding="async"
        fetchPriority={priority ? "high" : undefined}
      />
    );
  }
  return <VehiclePlaceholder category={category} className={className} caption={caption} />;
}
