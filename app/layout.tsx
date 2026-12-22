import React from "react";
import type { Metadata, Viewport } from "next";
import "driver.js/dist/driver.css";
import "./globals.css";
import "./mylearna.css";

import ApplicationSurface from "@/app/components/ApplicationSurface";
import { GuidancePendingTourLauncher } from "@/app/components/clean/guidance/GuidanceToggle";
import { captureDescription, captureFollowup, captureHeadline } from "@/app/lib/publicBrand";
import { buildPublicMetadata, PUBLIC_SITE_URL } from "@/app/lib/publicMetadata";

const PUBLIC_STRUCTURED_DATA = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${PUBLIC_SITE_URL}#organization`,
      name: "MyLearna",
      url: PUBLIC_SITE_URL,
      logo: `${PUBLIC_SITE_URL}/branding/mylearna-app-icon-512.png`,
    },
    {
      "@type": "WebSite",
      "@id": `${PUBLIC_SITE_URL}#website`,
      name: "MyLearna",
      url: PUBLIC_SITE_URL,
      description: captureDescription,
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
    title: "MyLearna Homeschool | Capture everyday learning",
    description: [captureHeadline, captureFollowup, captureDescription].join(" "),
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
          fontFamily: "var(--ml-font, Nunito, system-ui, sans-serif)",
        }}
      >
        <ApplicationSurface
          structuredData={
            <script
              type="application/ld+json"
              dangerouslySetInnerHTML={{ __html: JSON.stringify(PUBLIC_STRUCTURED_DATA) }}
            />
          }
          guidanceLauncher={<GuidancePendingTourLauncher />}
        >
          {children}
        </ApplicationSurface>
      </body>
    </html>
  );
}
