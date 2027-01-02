import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const publicLaunchSources = [
  "app/components/PublicSiteShell.tsx",
  "app/page.tsx",
  "app/homeschool/page.tsx",
  "app/governance/page.tsx",
  "app/components/public/ProductShell.tsx",
  "app/components/public/SignInPicker.tsx",
  "app/about/page.tsx",
  "app/get-started/page.tsx",
  "app/privacy/page.tsx",
  "app/terms/page.tsx",
  "app/start-free/page.tsx",
].map((file) => readFileSync(join(process.cwd(), file), "utf8"));

const read = (file: string) => readFileSync(join(process.cwd(), file), "utf8");

describe("public launch truthfulness", () => {
  it("does not present beta-only launch calls to action", () => {
    expect(publicLaunchSources.join("\n")).not.toMatch(
      /start free during beta|free beta v1|use mylearna now during beta/i,
    );
  });

  it("keeps the public launch routes on real support and signup paths", () => {
    const shell = publicLaunchSources[0];
    expect(shell).toContain('href: "/demo?source=public-header-demo"');
    expect(shell).toContain('href: "/contact"');
    expect(readFileSync(join(process.cwd(), "app/start-free/page.tsx"), "utf8")).toContain(
      'redirect("/signup")',
    );
  });

  it("leads with everyday capture and a fictional demo while registrations are paused", () => {
    const homepage = read("app/homeschool/page.tsx");
    const brand = read("app/lib/publicBrand.ts");
    expect(brand).toContain("Capture everyday learning.");
    expect(brand).toContain("See their story grow.");
    expect(homepage).toContain("New registrations remain paused");
    expect(homepage).toContain("January 2027 Australian reopening");
    expect(homepage).toContain('href="/demo?source=home-primary-demo&view=capture"');
    expect(homepage).toContain('href="/demo?source=home-final-demo"');
    expect(homepage).toContain('href="/login"');
    expect(homepage).not.toContain('href="/start-free');
    expect(homepage).not.toContain('label: "Create your family space"');
    expect(homepage).not.toContain('label: "Start free"');
    expect(homepage).not.toContain("Plan your week, capture learning as it happens");
    expect(homepage).not.toContain("Use MyLearna now while we continue improving with family feedback.");
    expect(homepage).not.toContain("Start free. Upgrade when you need more.");
    expect(homepage).not.toMatch(/\bOTP\b/i);
    expect(homepage).not.toMatch(/beta|early access|provisional/i);
  });

  it("makes the demo the shared public acquisition action", () => {
    const shell = read("app/components/PublicSiteShell.tsx");
    expect(shell).toContain('{ href: "/demo?source=public-header-demo", label: "Explore Homeschool demo" }');
    expect(shell).toContain('primaryCta = { label: "Explore Homeschool demo", href: "/demo?source=public-header-demo" }');
    expect(shell).not.toContain('{ href: "/start-free", label: "Start free" }');
  });

  it("keeps new registrations paused and existing parents able to sign in", () => {
    const paused = read("app/signup/page.tsx");
    expect(paused).toContain("New registrations are temporarily paused");
    expect(paused).toContain('redirect("/login")');
    expect(paused).not.toContain('redirect("/my-profile")');
    expect(paused).not.toContain('mode="signup"');
    expect(paused).toContain('href: "/login"');
    expect(read("app/login/page.tsx")).toContain('<EmailAuthPage mode="login"');
    expect(read("lib/authMagicLink.ts")).toContain('shouldCreateUser = input.mode === "signup"');
  });

  it("keeps email authentication behavior while updating signup copy", () => {
    const emailAuth = read("app/components/EmailAuthPage.tsx");
    expect(emailAuth).toContain('heroTitle = isSignup ? "Open your private MyLearna space"');
    expect(emailAuth).toContain("Enter your email and we’ll send a secure one-time link. There is no password to create, remember or reset.");
    expect(emailAuth).toContain("No password. No credit card. Your family space stays private.");
    expect(emailAuth).toContain("Send secure sign-in link");
    expect(emailAuth).toContain('"Check your inbox"');
    expect(emailAuth).toContain("Open the secure MyLearna link to continue. It may take a moment to arrive. Check spam or promotions if you do not see it.");
    expect(emailAuth).toContain("confirm your account and continue");
    for (const required of ["sendMagicLink", "buildAuthCallbackUrl", "normalizeAuthNextPath", "signInWithPassword", "handlePasswordSignIn", "showPasswordFallbackUi"]) {
      expect(emailAuth).toContain(required);
    }
    expect(emailAuth).not.toMatch(/\bOTP\b/i);
  });

  it("identifies both products and keeps their own canonical pages", () => {
    const layout = read("app/layout.tsx");
    expect(layout).toContain("MyLearna | Homeschool and Governance");
    const homeschool = read("app/homeschool/page.tsx");
    expect(homeschool).toContain("MyLearna Homeschool | Capture everyday learning");
    expect(homeschool).toContain("[captureHeadline, captureFollowup, captureDescription]");
    expect(homeschool).toContain('path: "/homeschool"');
    expect(read("app/governance/page.tsx")).toContain('path: "/governance"');
    expect(layout).toContain("metadataBase");
    expect(layout).toContain("p:domain_verify");
    expect(layout).toContain("msvalidate.01");
  });

  it("publishes only truthful site-level structured data", () => {
    const layout = read("app/layout.tsx");
    expect(layout).toContain('type="application/ld+json"');
    expect(layout).toContain('"@type": "Organization"');
    expect(layout).toContain('"@type": "WebSite"');
    expect(layout).toContain('"@context": "https://schema.org"');
    expect(layout).not.toMatch(/aggregateRating|review|award|accreditation|priceRange/i);
  });

  it("keeps crawler rules and sitemap limited to truthful public discovery", () => {
    const robots = read("app/robots.ts");
    const sitemap = read("app/sitemap.ts");
    expect(robots).toContain('"/"');
    expect(robots).toContain('userAgent: "OAI-SearchBot"');
    expect(robots).toContain('"/demo"');
    expect(robots).toContain('"/api/"');
    expect(robots).toContain('"/my-day"');
    expect(robots).toContain('"/my-*"');
    expect(robots).toContain('"/reports"');
    expect(robots).toContain('"/reports/"');
    for (const path of ["/homeschool", "/governance", "/demo"]) {
      expect(sitemap).toContain(JSON.stringify(path));
      expect(robots).toContain(JSON.stringify(path));
    }
    expect(sitemap).not.toContain("/authority-service");
    expect(sitemap).toContain('"/homeschool-learning-evidence"');
    expect(robots).toContain('"/homeschool-answers"');
    expect(sitemap).toContain('"/homeschool-answers"');
    expect(sitemap).not.toContain('"/login"');
    expect(sitemap).not.toContain('"/signup"');
    expect(sitemap).not.toContain('"/start-free"');
    expect(sitemap).not.toContain("changeFrequency");
    expect(sitemap).not.toContain("priority");
    expect(sitemap).not.toContain("LAST_MODIFIED");
    expect(sitemap).not.toContain("lastModified:");
  });

  it("does not expand public positioning into authenticated or unbuilt product claims", () => {
    const homepage = ["app/page.tsx", "app/homeschool/page.tsx", "app/governance/page.tsx"].map(read).join("\n");
    expect(homepage).not.toMatch(/educational intelligence|adaptive diagnostics|LMS|analytics engine/i);
    expect(homepage).not.toMatch(/bulk upload|CSV functionality|second approver/i);
    expect(read("app/privacy/page.tsx")).toContain("Account and sign-in information");
    expect(read("app/terms/page.tsx")).toContain("Terms of Use");
  });

  it("keeps secondary public pages in present-tense product language", () => {
    expect(read("app/about/page.tsx")).not.toMatch(/being designed|being built|stay close to the launch|help shape the workflow/i);
    expect(read("app/contact/page.tsx")).not.toMatch(/stay close to the launch|early feedback helps shape|launch information/i);
    const pricing = read("app/pricing/page.tsx");
    const pricingLayout = read("app/pricing/layout.tsx");
    expect(pricing).toContain('heroTitle="Family learning records and storage"');
    expect(pricing).toContain("without a subscription or credit card");
    expect(pricing).toContain("Optional media storage");
    expect(pricing).not.toMatch(/There are no paid tiers|href="\/start-free|href="\/checkout/i);
    expect(pricing).toContain('href="/demo?source=pricing-bottom-demo"');
    expect(pricing).toContain('href="/learning-preview?studio=week"');
    expect(pricingLayout).toContain("Free plan and optional media storage");
  });
});
