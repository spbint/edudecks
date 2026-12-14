import * as Sentry from "@sentry/nextjs";
import { isAuthorityServicePath } from "./lib/authority-enrolment/privacy";

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("./sentry.server.config");
  }

  if (process.env.NEXT_RUNTIME === "edge") {
    await import("./sentry.edge.config");
  }
}

export const onRequestError: typeof Sentry.captureRequestError = (error, request, context) => {
  if (isAuthorityServicePath(request.path) || isAuthorityServicePath(context.routePath)) return;
  return Sentry.captureRequestError(error, request, context);
};
