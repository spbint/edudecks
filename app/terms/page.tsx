import FamilyNotice from "@/app/components/FamilyNotice";
import { buildPublicMetadata } from "@/app/lib/publicMetadata";

export const metadata = { ...buildPublicMetadata({title:"Terms of Use | MyLearna", description:"Read what is included in Australian Homeschool, what stays under your control and how to resolve a problem.", path:"/terms"}), robots:{index:false,follow:false} };

const sections = [
  [
    "Who can use MyLearna",
    "These proposed terms cover Australian Homeschool family use. The account holder must be an adult authorised to manage the learner’s information. Use accurate account details and protect your sign-in codes. Contact us promptly if another person may have accessed your account.",
    "While registrations are paused, existing families can sign in. The demo uses fictional examples and does not save learning records to an account. A preview feature does not promise future availability."
  ],
  [
    "What the family service covers",
    "You can plan learning, keep private evidence, organise a portfolio and prepare family reports. You choose which observations to record and which entries to include. Check dates, learners and content before downloading or sharing a report.",
    "This Australian release excludes automated regulatory guidance and statutory reminders. Keep your own deadline calendar and check the requirements that apply to your family. A family report does not register a learner, submit an application or guarantee acceptance. Recorded dates and messages may still appear."
  ],
  [
    "Your work and permissions",
    "You retain your rights in the material you provide. Only add material you have permission to use. Give learners a say in what is recorded and shared. Ask before including another person’s work or image.",
    "You give MyLearna and its service providers limited permission to store, copy, display and process that material to provide, protect and support the features you use. This includes preparing the reports you request. This permission does not authorise advertising with your family’s work. It ends when the relevant copies are removed."
  ],
  [
    "Sharing and safe use",
    "Keep private records out of public discussions. If Community is available, other members can see your posts. Do not post learner names, identifying photos, private documents or contact details. Do not harass others, spam, impersonate someone or interfere with accounts or services.",
    "Only share reports with intended recipients. Check access before sending. Removing a link cannot recall downloaded copies. If something was shared by mistake, contact us without forwarding the record."
  ],
  [
    "Storage and charges",
    "New storage purchases are paused. Using the fictional demo does not start a subscription. No payment is required to save a text note in an existing free family account. Media has a separate allowance shown in My Settings. If you reach it, you can still use text notes.",
    "We will show the total cost, period, limits and any renewal arrangements before offering a paid option. A new charge requires a separate choice. If an earlier payment is pending, missing or duplicated, contact us before paying again. Send a receipt reference only, never a card number."
  ],
  [
    "Problems, interruption and account closure",
    "Email hello@mylearna.com to report a fault, dispute a restriction or request closure. Tell us what happened and the outcome you want. We will investigate and explain our response. Keep copies of important records, particularly before closing an account. See the privacy policy for deletion and retention.",
    "We may limit access where reasonably necessary to address misuse, a security incident or a legal obligation. Where safe and lawful we will explain why, offer a review and restore access when the issue is resolved. We will give reasonable notice of planned closures and an opportunity to export records where practicable."
  ],
  [
    "Your rights and changes to these terms",
    "Nothing here excludes or limits rights or remedies that cannot be excluded under Australian Consumer Law or other applicable law. Depending on the circumstances, a remedy may include fixing the service, cancellation, a refund or compensation.",
    "We will explain material changes in advance where practicable and seek agreement where required. If a change does not suit your family, contact us about export and closure. Urgent safety or legal changes may take effect sooner. Existing rights are preserved."
  ]
];

export default function Page(){
  return <FamilyNotice title="Terms of Use" intro="Read what is included in Australian Homeschool, what stays under your control and how to resolve a problem." privacy={false} sections={sections}/>;
}
