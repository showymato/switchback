import { VehiclePlaceholder } from "./VehiclePlaceholder";
import type { VehicleCategory } from "@/db/schema";
import { mediaUrl } from "@/lib/media";

// No `fileKey` means no real partner-supplied photo exists yet — show an honest
// illustrated placeholder instead of a stock photo that would misrepresent the vehicle.
export function VehicleImage({
  fileKey,
  thumbKey,
  alt = "",
  sizes = "(max-width: 640px) 100vw, 480px",
  category,
  className,
  priority = false,
  caption = true,
}: {
  fileKey?: string | null;
  /** 720px variant, offered to small screens and cards. */
  thumbKey?: string | null;
  alt?: string;
  sizes?: string;
  category: VehicleCategory;
  className?: string;
  priority?: boolean;
  caption?: boolean;
}) {
  if (fileKey) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- uploads are already resized to WebP in two widths
      <img
        src={mediaUrl(thumbKey ?? fileKey)}
        srcSet={thumbKey ? `${mediaUrl(thumbKey)} 720w, ${mediaUrl(fileKey)} 1920w` : undefined}
        sizes={thumbKey ? sizes : undefined}
        alt={alt}
        className={className}
        loading={priority ? "eager" : "lazy"}
        decoding="async"
        fetchPriority={priority ? "high" : undefined}
      />
    );
  }
  return <VehiclePlaceholder category={category} className={className} caption={caption} />;
}
