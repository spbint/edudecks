import ContactContent from "./ContactContent";
import { familyReportAddress } from "@/lib/email/sendSupportReportEmail";
import { resolveMylearnaEmailFrom, resolveResendApiKey } from "@/lib/email/resendConfig";

export default function ContactPage() {
  const status = familyReportAddress() === "hello@mylearna.com"
    ? (resolveResendApiKey() && resolveMylearnaEmailFrom() ? "shared" : "email")
    : "direct";
  return <ContactContent status={status} />;
}
