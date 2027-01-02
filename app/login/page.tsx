import EmailAuthPage from "@/app/components/EmailAuthPage";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Sign in | MyLearna",
  description: "Sign in to access your MyLearna workspaces.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function LoginPage() {
  return <EmailAuthPage mode="login" />;
}
