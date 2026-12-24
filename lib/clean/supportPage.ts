const familyPages = new Set([
  "my-day","my-capture","my-portfolio","my-reports","my-outputs","my-profile",
  "my-calendar","my-settings","my-pathways","my-community","my-learna","my-programs",
  "my-resources","my-skills","my-assessments","my-curriculum","my-plan",
]);

// Keep only the product area. Queries, nested identifiers and unknown paths stay out of email.
export function supportArea(input: unknown) {
  if (typeof input !== "string" || !input.startsWith("/")) return "Other";
  const area = input.slice(1).split(/[/?#]/,1)[0];
  return familyPages.has(area) ? "/" + area : "Other";
}
