"use client";

import React from "react";
import { familyRegistrationOpen } from "@/lib/familyRegistration";
import { StorageComparison } from "./StorageComparison";
import Link from "next/link";
import PublicSiteShell, {
  publicButtonStyle,
  publicCardStyle,
  publicPill,
} from "@/app/components/PublicSiteShell";

import { FREE_EVIDENCE_MEDIA_ALLOWANCE_BYTES } from "@/lib/clean/entitlements/evidenceMedia";
import { formatMediaStorageBytes, MEDIA_TIER_CATALOG } from "@/lib/clean/entitlements/mediaTierCatalog";

const included = formatMediaStorageBytes(FREE_EVIDENCE_MEDIA_ALLOWANCE_BYTES);
const options = MEDIA_TIER_CATALOG.filter(tier => tier.availableForPurchase);

const INCLUDED_FEATURES = [
  "Plan learning across the week and use My Day",
  "Capture learning moments, including photos and notes",
  "Build a learner Portfolio from saved evidence",
  "Use MyLearna to understand the learning record",
  "Prepare and create useful learning reports and PDFs",
] as const;

export default function PricingPage() {
  return (
    <PublicSiteShell
      eyebrow="Family pricing"
      heroTitle="Family learning records and storage"
      heroText={familyRegistrationOpen() ? "Plan learning, save notes and create reports without a subscription or credit card. Extra media storage is optional. Existing families can sign in." : "Plan learning, save notes and create reports without a subscription or credit card. Extra media storage is optional. New registrations are paused. Existing families can sign in."}
      heroBadges={["$0", "No subscription", "No credit card", "Private family space"]}
      primaryCta={{ label: "Try Learning Studio", href: "/learning-preview?studio=week" }}
      secondaryCta={{ label: "See how learning becomes a report", href: "/demo?source=pricing-secondary-demo" }}
      asideTitle="Family media storage"
      asideText={`Your family shares ${included} of free media storage each learning year. You can keep adding text records when it fills up.`}
    >
      <section style={{ ...publicCardStyle(), marginBottom: 24 }}>
        <div style={{ marginBottom: 10 }}>
          <span style={publicPill("#dbeafe", "#1d4ed8")}>Free</span>
        </div>

        <div style={{ fontSize: 34, fontWeight: 900, color: "#0f172a", marginBottom: 8 }}>
          $0
        </div>

        <h2 style={{ margin: "0 0 10px", fontSize: 24, lineHeight: 1.2, color: "#0f172a" }}>
          Use MyLearna Homeschool without a paid plan.
        </h2>

        <p style={{ margin: "0 0 18px", fontSize: 15, lineHeight: 1.6, color: "#475569", maxWidth: 760 }}>
          Your family shares {included} of free media storage each learning year. When it fills up, you can keep adding text records and using your portfolio and basic reports.
        </p>

        <div style={{ display: "grid", gap: 10, marginBottom: 18 }}>
          {INCLUDED_FEATURES.map((feature) => (
            <div
              key={feature}
              style={{
                border: "1px solid #e5e7eb",
                borderRadius: 12,
                padding: "12px 14px",
                background: "#ffffff",
                fontSize: 14,
                fontWeight: 700,
                color: "#334155",
              }}
            >
              {feature}
            </div>
          ))}
        </div>

        <Link href="/learning-preview?studio=week" style={publicButtonStyle(true)}>
          Try Learning Studio
        </Link>
      </section>

      <section
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 280px), 1fr))",
          gap: 18,
          marginBottom: 24,
        }}
      >
        <div style={publicCardStyle()}>
          <div style={{ fontSize: 18, fontWeight: 900, marginBottom: 10, color: "#0f172a" }}>
            Optional media storage
          </div>
          <p style={{ margin: 0, fontSize: 14, color: "#475569", lineHeight: 1.6 }}>
            Need more room for photos? Where available, choose a larger family allowance for one learning year with a one-time payment. Check your family’s media storage settings for availability and the current price before you pay.
          </p>
          <p style={{ margin: "12px 0 0", fontWeight: 700, color: "#17204b" }}>
            {options.map(tier => tier.allowanceLabel).join(" · ")}
          </p>
          <StorageComparison/>
        </div>

        <div style={publicCardStyle()}>
          <div style={{ fontSize: 18, fontWeight: 900, marginBottom: 10, color: "#0f172a" }}>
            Use it at your pace
          </div>
          <p style={{ margin: 0, fontSize: 14, color: "#475569", lineHeight: 1.6 }}>
            Start with one learner and one learning moment, then keep using the same connected Plan → Capture → Portfolio → Report workflow as your records build.
          </p>
        </div>
      </section>

      <section
        style={{
          ...publicCardStyle(),
          background: "linear-gradient(135deg, rgba(79,124,240,0.06) 0%, rgba(139,124,246,0.06) 100%)",
          border: "1px solid #bfdbfe",
          display: "grid",
          gap: 14,
        }}
      >
        <h2 style={{ margin: 0, fontSize: 22, color: "#0f172a" }}>See the learning record come together</h2>
        <p style={{ margin: 0, fontSize: 14, color: "#334155", lineHeight: 1.6, maxWidth: 760 }}>
          Explore the fictional Carter family to see how a learning moment moves from today into a Portfolio and a report, or try Learning Studio with fictional examples.
        </p>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          <Link href="/demo?source=pricing-bottom-demo" style={publicButtonStyle(true)}>
            See how learning becomes a report
          </Link>
          <Link href="/learning-preview?studio=week" style={publicButtonStyle(false)}>
            Try Learning Studio
          </Link>
        </div>
      </section>
    </PublicSiteShell>
  );
}
