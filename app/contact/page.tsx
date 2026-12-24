"use client";

import React from "react";
import PublicSiteShell, { publicCardStyle } from "@/app/components/PublicSiteShell";

export default function ContactPage() {
  return (
    <PublicSiteShell
      eyebrow="Questions and feedback"
      heroTitle="Contact MyLearna"
      heroText="Ask about planning, learning records, reports or access to an existing account."
      primaryCta={{ label: "Explore the demo", href: "/demo?source=contact-primary" }}
      secondaryCta={{ label: "Sign in", href: "/login" }}
      asideTitle="Before you write"
      asideText="New registrations are paused. You can explore the demo using a fictional family."
    >
      <section aria-labelledby="contact-email" style={publicCardStyle()}>
        <h2 id="contact-email">Email MyLearna</h2>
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
