import "server-only";
import { liveBackend } from "./review-backend";

export function authorityEnrolmentEnabled(): boolean {
  if (process.env.VERCEL_ENV === "production" || liveBackend) {
    return liveBackend && process.env.VERCEL_ENV === "production"
      && process.env.VERCEL_GIT_COMMIT_REF === "main"
      && process.env.AUTHORITY_ENROLMENT_ENABLED === "private-pilot";
  }
  return process.env.AUTHORITY_ENROLMENT_ENABLED === "true";
}
