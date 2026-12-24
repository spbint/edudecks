import FamilyNotice from "@/app/components/FamilyNotice";
import { buildPublicMetadata } from "@/app/lib/publicMetadata";

export const metadata = { ...buildPublicMetadata({title:"Privacy Policy | MyLearna", description:"A guide for Australian families to what MyLearna collects, who can see it and how to ask for help.", path:"/privacy"}), robots:{index:false,follow:false} };

const sections = [
  [
    "For parents and young people",
    "MyLearna helps an adult organise learning at home. A parent or guardian can record what a child learnt and choose work for a family report. If you are a young person, ask your trusted adult to show you what they saved. You can ask us about your information or tell us if something feels wrong.",
    "Adults should explain what they record in language the learner understands. Involve them in decisions, respect their capacity to make their own choices and obtain any permission needed. Leave out medical histories, diagnoses, identity documents and information about other children."
  ],
  [
    "Account and sign-in information",
    "We collect your email, account identifier, authentication and session information to send codes, sign you in, protect the account and investigate misuse. For new families, your Australian state or territory helps determine eligibility. Without these details we cannot set up the account. The fictional demo works without registration.",
    "Your browser may keep session information, setup choices and preferences. Use a private device when possible and sign out on shared devices. Clearing browser data can remove local preferences but does not delete your account."
  ],
  [
    "Learning records and choices",
    "We receive details you enter about your family and learners, learning years, plans, notes, dates, work samples, attachments, selections and report history. We use these to display your calendar, organise evidence and produce reports you request. A family member may provide information about a learner.",
    "Use the minimum detail needed. A first name or nickname can be enough for a private note. A photo is optional. Check backgrounds and file details for names or locations. Leaving out an attachment means it will not appear in the record."
  ],
  [
    "Who can see a record",
    "Private evidence is for your family workspace. People with authorised access may see it. Service providers and authorised support staff may need limited access to operate, secure or troubleshoot the service. We may also disclose information where required or authorised by law.",
    "Saving a note does not send it to an education authority. Check the recipient and contents before sharing a link or PDF. Someone who receives a copy may keep it. Where Community is available, posts and replies can be seen by other members. Keep learner information out of posts."
  ],
  [
    "Support and technical information",
    "Emailing support shares your address, message and any attachments. We use these to respond and resolve the issue. Page reports include the category, message, page area and time, without an automatic reply address. Email us separately if you want a reply.",
    "Hosting and error logs may include an IP address, device or browser details, request paths, times and error information. We use these to diagnose failures and keep the service working. This preview disables the optional Google Analytics, Google Ads, Meta Pixel and PostHog tracking integrations."
  ],
  [
    "Service providers and overseas handling",
    "Supabase provides authentication, database and file storage. Vercel hosts the application. Resend delivers service emails. Google Workspace handles support correspondence. Sentry can process technical errors where enabled.",
    "The fictional staging database is in Singapore. Resend stores email data in the United States. Hosting, diagnostics and support may involve further overseas processing. These staging details do not establish where every live family record would be processed. We will identify the expected destinations before opening registration."
  ],
  [
    "Keeping, exporting and deleting records",
    "Keep your own copy of important work. Download reports and save original files before removing a learner. A report may omit files or notes you did not select. Deleting a learner in My Profile can permanently remove linked evidence, portfolio highlights and reports. Some family media, plans and calendar entries can remain without the learner link. Some linked records can prevent deletion. Contact us for a full review.",
    "To close an account or request deletion, email us from the account address. We will check authority, explain what can be removed and tell you about any records kept for a legal, security or dispute purpose. Closing an account and deleting a learner are different actions.",
    "The proposed approach is to remove or de-identify information once it is no longer needed, subject to lawful retention. Backup copies may remain until rotation. Support mail, technical logs and backups have separate lifetimes. Exact periods are pending review."
  ],
  [
    "Access, correction and privacy complaints",
    "You can review family records in the app. Email hello@mylearna.com to request access, a correction, a copy or a deletion, or to raise a concern. A young person can also contact us directly. Tell us the outcome you want. We may need to verify your identity and authority before disclosing information.",
    "We will acknowledge the complaint, investigate, explain the result and any next steps, and give reasons if we cannot fulfil a request where permitted. If unresolved, you may be able to complain to the Office of the Australian Information Commissioner at www.oaic.gov.au."
  ]
];

export default function Page(){
  return <FamilyNotice title="Privacy Policy" intro="A guide for Australian families to what MyLearna collects, who can see it and how to ask for help." privacy={true} sections={sections}/>;
}
