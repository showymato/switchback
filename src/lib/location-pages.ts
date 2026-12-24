import type { Category } from "./search";

/** Search pages for one kind of vehicle in one town. A page exists only while that town has a match. */
export const LOCATION_PAGES: Record<string, { label: string; plural: string; category: Category; make?: string; model?: string }> = {
  "bike-rentals": { label: "Bike rentals", plural: "motorcycles", category: "motorcycle" },
  "scooter-rentals": { label: "Scooter rentals", plural: "scooters", category: "scooter" },
  "car-rentals": { label: "Car rentals", plural: "cars", category: "car" },
  "suv-rentals": { label: "SUV and 4×4 rentals", plural: "SUVs and 4×4s", category: "suv" },
  "thar-rentals": { label: "Mahindra Thar rentals", plural: "Mahindra Thars", category: "suv", make: "Mahindra", model: "Thar" },
  "royal-enfield-rentals": { label: "Royal Enfield rentals", plural: "Royal Enfield motorcycles", category: "motorcycle", make: "Royal Enfield" },
};

export const townSlug = (town: string) => town.toLowerCase().replace(/ /g, "-");
