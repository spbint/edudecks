"use client";

import { Suspense, useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { privateLearningPath } from "@/lib/clean/privateLearningPath";
import { isAuthorityServicePath } from "@/lib/authority-enrolment/privacy";
import { AuthUserProvider } from "@/app/components/AuthUserProvider";
import GoogleAnalyticsPageTracker from "@/app/components/GoogleAnalyticsPageTracker";
import PwaAnalyticsProvider from "@/app/components/clean/analytics/PwaAnalyticsProvider";
import GoogleAdsTag from "@/app/components/GoogleAdsTag";
import MetaPixel from "@/app/components/MetaPixel";
import { GuidanceProvider } from "@/app/components/clean/guidance/GuidanceProvider";

const GA_MEASUREMENT_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ?? "G-4MRBYZENKS";

export default function ApplicationSurface({
  children,
  structuredData,
  guidanceLauncher,
}: { children: ReactNode; structuredData: ReactNode; guidanceLauncher: ReactNode }) {
  const pathname = usePathname();
  const authority = isAuthorityServicePath(pathname);
  const studio=pathname==="/learning-preview" || pathname==="/learning-preview/";
  const boundary=authority?"authority":studio?"studio":privateLearningPath(pathname)?"family":"public";
  const [initialBoundary]=useState(boundary);
  const crossedBoundary=pathname!==null && boundary!==initialBoundary;
  useEffect(() => {
    // Installed scripts and a CSP belong to a document, even after a client
    // navigation. A future Next Link must also cross this boundary by document.
    if (crossedBoundary) window.location.reload();
  }, [crossedBoundary]);
  if (crossedBoundary) return null;
  if (!pathname || authority || studio) return <>{children}</>;

  return (
    <>
      {boundary==="public"&&<>
      {structuredData}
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
      </>}
      <AuthUserProvider>
        <GuidanceProvider>
          <Suspense fallback={<div />}>{children}</Suspense>
          {guidanceLauncher}
        </GuidanceProvider>
      </AuthUserProvider>
    </>
  );
}
