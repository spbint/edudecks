import { headers } from "next/headers";
import React from "react";
import { FamilyWorkspaceProvider } from "@/app/components/FamilyWorkspaceProvider";
import CleanFamilyWorkspaceProvider from "@/app/components/clean/CleanFamilyWorkspaceProvider";
import { MyLearnaCoachProvider } from "@/app/components/clean/coach/MyLearnaCoachProvider";
import MyLearnaAppShellV2 from "@/app/components/clean/design-v2/MyLearnaAppShellV2";
import { requireAuthenticatedRoute } from "@/lib/auth/serverRouteAuth";

export default async function CleanRouteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const path = (await headers()).get("x-mylearna-family-return")?.split("?")[0];
  const destination = path === "/my-profile" || path === "/my-settings" ? path : "/clean-my-day";
  await requireAuthenticatedRoute(destination);

  return (
    <FamilyWorkspaceProvider>
      <CleanFamilyWorkspaceProvider>
        <MyLearnaCoachProvider>
          <MyLearnaAppShellV2>{children}</MyLearnaAppShellV2>
        </MyLearnaCoachProvider>
      </CleanFamilyWorkspaceProvider>
    </FamilyWorkspaceProvider>
  );
}
