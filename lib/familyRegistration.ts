// Deliberate build-time release. A date change alone cannot open registration.
export function familyRegistrationOpen() {
  return process.env.NEXT_PUBLIC_MYLEARNA_FAMILY_REGISTRATION === "open";
}
