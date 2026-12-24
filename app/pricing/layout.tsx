import type { Metadata } from "next";
import { buildPublicMetadata } from "@/app/lib/publicMetadata";

export const metadata: Metadata = buildPublicMetadata({
  title: "MyLearna Homeschool Pricing | Free plan and optional media storage",
  description:
    "The free plan includes planning, text records, portfolios and basic reports. Extra family media storage is optional for each learning year.",
  path: "/pricing",
});

export default function PricingLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
