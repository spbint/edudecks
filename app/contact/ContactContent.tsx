"use client";

import React from "react";
import PublicSiteShell, { publicCardStyle } from "@/app/components/PublicSiteShell";

export default function ContactContent({ status }: { status: "email" | "shared" | "direct" }) {
  return (
    <PublicSiteShell
      eyebrow="Questions and feedback"
      heroTitle="Contact MyLearna"
      heroText="Ask about planning, learning records, reports or access to an existing account."
      primaryCta={{ label: "Explore the demo", href: "/demo?source=contact-primary" }}
      secondaryCta={{ label: "Sign in", href: "/login" }}
    >
      <section aria-labelledby="contact-email" style={publicCardStyle()}>
        <p><a style={{textDecoration:"underline"}} href="/get-started#help">Find answers about setup, missing notes and reports</a></p>
        <h2 id="contact-email">Email MyLearna</h2>
        <p>If you need a reply, email us directly. Problem reports do not include your email address.</p>
        {status === "shared" && <p>Problem reports are addressed to the same inbox.</p>}
        {status === "email" && <p>In-app reporting is unavailable here. Please use the email link below.</p>}
        <p>
          <a href="mailto:hello@mylearna.com" style={{ overflowWrap: "anywhere" }}>
            hello@mylearna.com
          </a>
        </p>
        <p>
          Open the link to draft an email, or copy the address into your email app.
          You choose when to send it.
        </p>
        <p>
          Tell us which page you were using and what happened. Please leave out
          children’s names, learning records, passwords and sign-in codes.
        </p>
      </section>
    </PublicSiteShell>
  );
}
