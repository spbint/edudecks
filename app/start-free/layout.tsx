import type { Metadata } from "next";
import { buildPublicMetadata } from "@/app/lib/publicMetadata";

export const metadata: Metadata = buildPublicMetadata({
  title: "Registration status | MyLearna Homeschool",
  description:
    "Check registration availability for MyLearna Homeschool and find the sign-in link for existing families.",
  path: "/start-free",
});

export default function StartFreeLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}

