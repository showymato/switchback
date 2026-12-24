/** Reasons a partner may propose a deduction from a deposit. */
export const CHARGE_CATEGORIES = {
  damage: { label: "New damage", needsPhoto: true },
  missing_accessory: { label: "Missing accessory", needsPhoto: true },
  cleaning: { label: "Cleaning", needsPhoto: true },
  fuel: { label: "Fuel shortfall", needsPhoto: true },
  extra_km: { label: "Extra kilometres", needsPhoto: false },
  late_return: { label: "Late return", needsPhoto: false },
  traffic_fine: { label: "Traffic fine or challan", needsPhoto: true },
  other: { label: "Other", needsPhoto: true },
} as const;

export type ChargeCategory = keyof typeof CHARGE_CATEGORIES;

/** Worked out by the server from the inspection record, so a partner never types these amounts. */
export const COMPUTED_CATEGORIES: ChargeCategory[] = ["extra_km", "late_return"];
