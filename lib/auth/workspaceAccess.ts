import { normalizeAuthNextPath } from "@/lib/authRedirect";

export type WorkspaceAccess = {
  staff: boolean;
  guardian: boolean;
  family: "ready" | "settings" | "none";
};
export type Product = "office" | "reporting" | "family";
export type EntryDecision =
  | { kind: "open"; path: string }
  | { kind: "choose"; products: Product[] }
  | { kind: "unassigned" | "unavailable" };
export type EntryPrompt = Exclude<EntryDecision, { kind: "open" }>;

const office = "/authority-service/office";
const reporting = "/authority-service/access";

// Only retain known internal family destinations. Do not bounce back to auth,
// sign-out, an arbitrary API route, or a URL supplied by the server response.
function familyDestination(path: string) {
  if (path.length > 4096 || !/^\/(?:clean-)?my-[a-z0-9-]+(?:\/[a-z0-9_-]+)*(?:[?#]|$)/i.test(path))
    return "/my-day";
  return path;
}

export function decideWorkspace(
  access: WorkspaceAccess,
  next: string,
  selection?: Product,
  showChoices = false,
): EntryDecision {
  const products: Product[] = [];
  if (access.staff) products.push("office");
  if (access.family !== "none") products.push("family");
  if (access.guardian) products.push("reporting");
  if (!products.length) return { kind: "unassigned" };
  if ((selection && !products.includes(selection)) || (!selection && (showChoices || products.length > 1))) {
    return { kind: "choose", products };
  }
  const product = selection ?? products[0];
  if (product === "office") return { kind: "open", path: office };
  // The explicit /access destination below remains the invitation gate.
  if (product === "reporting") return { kind: "open", path: "/authority-service/review?authority=family#home" };
  const destination = familyDestination(normalizeAuthNextPath(next));
  return {
    kind: "open",
    path: access.family === "settings" && destination !== "/my-profile" ? "/my-settings" : destination,
  };
}

// The probe verifies the cookie session on the server before we leave the login page.
// Explicit, separately protected destinations (including invitation acceptance) retain
// their own access gates. General and family entry always use verified memberships.
export async function resolveWorkspace(next: string, selection?: Product, showChoices = false): Promise<EntryDecision> {
  const path = normalizeAuthNextPath(next);
  const direct =
    path === office || path === reporting || path === "/founder" || path.startsWith("/founder?");
  const expires = Date.now() + 5000;
  try {
    do {
      const response = await fetch("/api/auth/session-ready", {
        method: direct ? "GET" : "POST",
        cache: "no-store",
        credentials: "same-origin",
        headers: { "x-mylearna-auth-probe": "1" },
        signal: AbortSignal.timeout(8000),
      });
      if (response.ok) {
        const body = await response.json();
        if (body?.ready !== true) break;
        if (direct) return { kind: "open", path };
        const access = body.access;
        if (
          typeof access?.staff !== "boolean" ||
          typeof access.guardian !== "boolean" ||
          !["ready", "settings", "none"].includes(access.family)
        )
          break;
        return decideWorkspace(access, path, selection, showChoices);
      }
      if (response.status !== 401) break;
      await new Promise((resolve) => setTimeout(resolve, 250));
    } while (Date.now() < expires);
  } catch {
    // Never infer missing access from a network error, incomplete schema or stale cookie.
  }
  return { kind: "unavailable" };
}
