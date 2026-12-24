export const slugify = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export function policyHeadings(body: string) {
  return [...body.matchAll(/^## (.+)$/gm)].map((m) => ({ id: slugify(m[1].trim()), text: m[1].trim() }));
}
