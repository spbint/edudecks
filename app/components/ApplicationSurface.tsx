"use client";

import { Suspense, useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { privateLearningPath } from "@/lib/clean/privateLearningPath";
import { isAuthorityServicePath } from "@/lib/authority-enrolment/privacy";
import { AuthUserProvider } from "@/app/components/AuthUserProvider";
import { GuidanceProvider } from "@/app/components/clean/guidance/GuidanceProvider";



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
      {boundary==="public" && structuredData}
      <AuthUserProvider>
        <GuidanceProvider>
          <Suspense fallback={<div />}>{children}</Suspense>
          {guidanceLauncher}
        </GuidanceProvider>
      </AuthUserProvider>
    </>
  );
}
