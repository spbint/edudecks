export type Integrity = {
  method: "direct" | "copied" | "selected" | "uploaded" | "legacy";
  digest?: string;
  kinds?: ("calendar" | "portfolio" | "pdf")[];
};

export const integrityError = "The stored review could not be verified. Stop using this copy and contact the registrar.";

export function sourceLabel(info?: Integrity) {
  if (!info || info.method === "legacy") return "Earlier submission · source history unavailable";
  if (info.method === "copied") return "First example copied from the portfolio";
  if (info.method === "uploaded") return "Guardian-supplied PDF";
  if (info.method === "selected") {
    const kinds = [...new Set(info.kinds ?? [])].join(" and ");
    return "Guardian-prepared copy" + (kinds ? " · " + kinds + " selection" : "");
  }
  return "Guardian-supplied example";
}

export function matchesSeal(expected?: string, info?: Integrity) {
  if (!expected) return !info || (info.method === "legacy" && !info.digest);
  return /^[a-f0-9]{64}$/.test(expected) && info?.digest === expected && info.method !== "legacy";
}
