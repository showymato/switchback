/**
 * Towns GOibex covers, across all 12 districts of Himachal Pradesh. Partners pick one of
 * these for each pickup counter, and travellers search by them. Coordinates are approximate
 * town centres used only to position the map, never shown as a pickup point.
 */
export const TOWNS = [
  { name: "Bilaspur", district: "Bilaspur", lat: 31.341, lng: 76.76 },
  { name: "Chamba", district: "Chamba", lat: 32.553, lng: 76.126 },
  { name: "Dalhousie", district: "Chamba", lat: 32.539, lng: 75.971 },
  { name: "Hamirpur", district: "Hamirpur", lat: 31.686, lng: 76.521 },
  { name: "Bir Billing", district: "Kangra", lat: 32.043, lng: 76.723 },
  { name: "Dharamshala", district: "Kangra", lat: 32.219, lng: 76.323 },
  { name: "McLeod Ganj", district: "Kangra", lat: 32.243, lng: 76.321 },
  { name: "Palampur", district: "Kangra", lat: 32.111, lng: 76.536 },
  { name: "Kalpa", district: "Kinnaur", lat: 31.537, lng: 78.255 },
  { name: "Reckong Peo", district: "Kinnaur", lat: 31.538, lng: 78.271 },
  { name: "Kasol", district: "Kullu", lat: 32.01, lng: 77.315 },
  { name: "Kullu", district: "Kullu", lat: 31.958, lng: 77.11 },
  { name: "Manali", district: "Kullu", lat: 32.243, lng: 77.189 },
  { name: "Kaza", district: "Lahaul and Spiti", lat: 32.228, lng: 78.071 },
  { name: "Keylong", district: "Lahaul and Spiti", lat: 32.571, lng: 77.032 },
  { name: "Mandi", district: "Mandi", lat: 31.709, lng: 76.932 },
  { name: "Narkanda", district: "Shimla", lat: 31.258, lng: 77.46 },
  { name: "Shimla", district: "Shimla", lat: 31.105, lng: 77.173 },
  { name: "Nahan", district: "Sirmaur", lat: 30.56, lng: 77.296 },
  { name: "Paonta Sahib", district: "Sirmaur", lat: 30.438, lng: 77.624 },
  { name: "Kasauli", district: "Solan", lat: 30.899, lng: 76.965 },
  { name: "Solan", district: "Solan", lat: 30.905, lng: 77.097 },
  { name: "Una", district: "Una", lat: 31.469, lng: 76.271 },
] as const;

export type Town = (typeof TOWNS)[number]["name"];

export const TOWN_NAMES = TOWNS.map((t) => t.name) as [Town, ...Town[]];

export function getTown(name: string | null | undefined) {
  return TOWNS.find((t) => t.name === name);
}

/** "Mall Road, Shimla". The town is dropped when the area already names it ("Old Manali"). */
export function placeLabel(area: string | null | undefined, town: string | null | undefined): string {
  if (!area) return town ?? "";
  if (!town || area.toLowerCase().includes(town.toLowerCase())) return area;
  return `${area}, ${town}`;
}

/** Towns grouped by district. */
export const DISTRICTS = [...new Set(TOWNS.map((t) => t.district))].map((district) => ({
  district,
  towns: TOWNS.filter((t) => t.district === district).map((t) => t.name),
}));
