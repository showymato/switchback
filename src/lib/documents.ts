/** Verification documents a partner can upload. Which ones are compulsory is an admin setting. */
export const DOCUMENT_TYPES: Record<string, { label: string; owner: "partner" | "vehicle"; expires: boolean }> = {
  business_registration: { label: "Business registration", owner: "partner", expires: false },
  rental_licence: { label: "Rent-a-Cab / Rent-a-Motorcycle licence", owner: "partner", expires: true },
  owner_identity: { label: "Owner’s photo ID", owner: "partner", expires: false },
  gst_certificate: { label: "GST certificate", owner: "partner", expires: false },
  registration_certificate: { label: "Registration certificate (RC)", owner: "vehicle", expires: true },
  insurance: { label: "Insurance covering rental use", owner: "vehicle", expires: true },
  permit: { label: "Permit", owner: "vehicle", expires: true },
  fitness_certificate: { label: "Fitness certificate", owner: "vehicle", expires: true },
  pollution_certificate: { label: "Pollution certificate (PUC)", owner: "vehicle", expires: true },
};

export function documentTypesFor(owner: "partner" | "vehicle") {
  return Object.entries(DOCUMENT_TYPES)
    .filter(([, d]) => d.owner === owner)
    .map(([value, d]) => ({ value, ...d }));
}
