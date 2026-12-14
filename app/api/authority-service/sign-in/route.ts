import { after } from "next/server";
import { authorityEnrolmentEnabled } from "@/lib/authority-enrolment/feature";
import { dispatchAuthorityMail, mailConfigurationReady, type SignInRequest } from "@/lib/authority-enrolment/mail.server";

const headers = {"Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer"};

async function readSignInRequest(request: Request): Promise<SignInRequest | null> {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  let size = 0;
  let json = "";
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.byteLength;
      if (size > 2048) { await reader.cancel(); return null; }
      json += decoder.decode(chunk.value, {stream:true});
    }
    const data = JSON.parse(json + decoder.decode());
    const email = typeof data?.email === "string" ? data.email.trim().toLowerCase() : "";
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
    const token = data.invitationToken ?? null;
    if (token !== null && (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token))) return null;
    return {email, invitationToken: token};
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

export async function POST(request: Request) {
  if (process.env.VERCEL_ENV === "production" || !authorityEnrolmentEnabled()) return new Response(null, {status:404, headers});
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return new Response(null, {status:403, headers});
  }
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return new Response(null, {status:415, headers});
  }
  const input = await readSignInRequest(request);
  if (!input) return Response.json({ok:false}, {status:400, headers});
  if (!mailConfigurationReady()) return Response.json({ok:false}, {status:503, headers});
  // Keep both the response and its timing independent of directory membership.
  after(async () => {
    try { await dispatchAuthorityMail(input); }
    catch { console.error("Authority sign-in mail could not be processed."); }
  });
  return Response.json({ok:true}, {headers});
}
