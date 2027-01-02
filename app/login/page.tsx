import EmailAuthPage from "@/app/components/EmailAuthPage";
import type { Metadata } from "next";
import { buildPublicMetadata } from "@/app/lib/publicMetadata";

type Props = { searchParams: Promise<{ next?: string | string[] }> };
function governance(next?: string | string[]) {
  const path = Array.isArray(next) ? next[0] : next;
  return path === "/authority-service/office" || path === "/authority-service/access";
}

const familyMetadata: Metadata = buildPublicMetadata({
  title: "Sign In to MyLearna | Homeschool Record Keeping",
  description:
    "Sign in to MyLearna to continue your homeschool record keeping, planning, portfolio, and reporting workflow.",
  path: "/login",
});

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  return governance((await searchParams).next)
    ? { title: "Sign in | MyLearna Governance", robots: { index: false, follow: false }, referrer: "no-referrer" }
    : familyMetadata;
}

export default async function LoginPage({ searchParams }: Props) {
  if (governance((await searchParams).next)) return <EmailAuthPage mode="login" />;
  return (
    <>
      <div
        role="status"
        style={{
          background: "#17204B",
          color: "#FFFFFF",
          padding: "12px 20px",
          textAlign: "center",
          fontSize: 14,
          fontWeight: 700,
          lineHeight: 1.5,
        }}
      >
        MyLearna Homeschool Australia opens January 2027. Existing families can still sign in below.
      </div>
      <EmailAuthPage mode="login" />
    </>
  );
}
