import React, { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import "driver.js/dist/driver.css";
import "./globals.css";

import { AuthUserProvider } from "@/app/components/AuthUserProvider";
import GoogleAnalyticsPageTracker from "@/app/components/GoogleAnalyticsPageTracker";
import PwaAnalyticsProvider from "@/app/components/clean/analytics/PwaAnalyticsProvider";
import GoogleAdsTag from "@/app/components/GoogleAdsTag";
import MetaPixel from "@/app/components/MetaPixel";
import { GuidanceProvider } from "@/app/components/clean/guidance/GuidanceProvider";
import { GuidancePendingTourLauncher } from "@/app/components/clean/guidance/GuidanceToggle";
import { buildPublicMetadata, PUBLIC_SITE_URL } from "@/app/lib/publicMetadata";

const GA_MEASUREMENT_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ?? "G-4MRBYZENKS";

const PUBLIC_STRUCTURED_DATA = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${PUBLIC_SITE_URL}#organization`,
      name: "MyLearna",
      url: PUBLIC_SITE_URL,
      logo: `${PUBLIC_SITE_URL}/branding/mylearna-logo.png`,
    },
    {
      "@type": "WebSite",
      "@id": `${PUBLIC_SITE_URL}#website`,
      name: "MyLearna",
      url: PUBLIC_SITE_URL,
      description:
        "MyLearna brings assessment evidence and everyday learning together so families can understand where a child is, see why, and know what to teach next.",
      publisher: {
        "@id": `${PUBLIC_SITE_URL}#organization`,
      },
    },
  ],
} as const;

export const metadata: Metadata = {
  metadataBase: new URL(PUBLIC_SITE_URL),
  applicationName: "MyLearna Homeschool",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      {
        url: "/branding/mylearna-app-icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
    ],
    apple: [
      {
        url: "/branding/mylearna-app-icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
    ],
    shortcut: ["/branding/mylearna-app-icon-192.png"],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "MyLearna",
  },
  formatDetection: {
    telephone: false,
  },
  ...buildPublicMetadata({
    title: "Homeschool Learning Intelligence | MyLearna",
    description:
      "Understand what current evidence suggests, connect assessment with everyday learning, and know what to teach next while building portfolios and reports.",
    path: "/",
  }),
  other: {
    "p:domain_verify": "98533292cbf37d9ea909b51a3bf70309",
    "msvalidate.01": "77EA8DD6A77A843814C049E90FFB3304",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#1d4ed8",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        style={{
          fontFamily: "Nunito, system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif",
        }}
      >
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(PUBLIC_STRUCTURED_DATA) }}
        />
        <script
          async
          src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`}
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              window.gtag = gtag;
              gtag('js', new Date());
              gtag('consent', 'default', {
                analytics_storage: 'granted',
                ad_storage: 'denied',
                ad_user_data: 'denied',
                ad_personalization: 'denied'
              });
              gtag('config', '${GA_MEASUREMENT_ID}', {
                anonymize_ip: true,
                allow_google_signals: false,
                allow_ad_personalization_signals: false
              });
            `,
          }}
        />
        <GoogleAnalyticsPageTracker />
        <PwaAnalyticsProvider />
        <GoogleAdsTag />
        <Suspense fallback={null}>
          <MetaPixel />
        </Suspense>
        <AuthUserProvider>
          <GuidanceProvider>
            <Suspense fallback={<div />}>{children}</Suspense>
            <GuidancePendingTourLauncher />
          </GuidanceProvider>
        </AuthUserProvider>
      </body>
    </html>
  );
}
