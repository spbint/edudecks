import "server-only";

export function authorityEnrolmentEnabled(): boolean {
  return process.env.AUTHORITY_ENROLMENT_ENABLED === "true";
}
