import ProductShell from "@/app/components/public/ProductShell";
import Walkthrough, { type Step } from "@/app/components/public/Walkthrough";
import s from "@/app/components/public/products.module.css";
import { buildPublicMetadata } from "@/app/lib/publicMetadata";

export const metadata = buildPublicMetadata({
  title: "MyLearna Governance | Home education for authorities",
  description:
    "Explore a fictional home education application, examine a shared work sample and follow the case through to independent review.",
  path: "/governance",
});

const steps = [
  {
    label: "Application",
    title: "Check the application",
    description:
      "An officer opens the application and identifies the evidence needed for this review. The family’s private journal stays outside the case.",
    status: "Received",
    heading: "Initial application",
    text: "A home education application includes a plan for mathematics. The family has selected one work sample for review.",
  },
  {
    label: "Evidence",
    title: "Examine the selected sample",
    description:
      "The officer can see the selected work and the explanation provided with it. The remaining portfolio is outside this example.",
    status: "One sample",
    heading: "Mathematics · Making 34",
    text: "The learner used three tens and four ones to represent 34 and explained how they counted on.",
    photo: true,
  },
  {
    label: "Follow-up",
    title: "Ask a focused question",
    description:
      "Where more context is needed, the officer can explain which detail would help. The family can respond without providing a complete journal.",
    status: "Example request",
    heading: "Clarify the level of support",
    text: "Did the learner choose the tens and ones independently, or did someone model the first step?",
  },
  {
    label: "Review",
    title: "Keep the decision independent",
    description:
      "An officer can record what the sample demonstrates and what remains uncertain. A separate authorised reviewer makes any decision required by the process.",
    status: "Pending review",
    heading: "Officer’s note",
    text: "The sample shows a correct representation of 34. The level of support is unconfirmed. No decision has been made.",
  },
] as const satisfies readonly Step[];

export default function GovernancePage() {
  return (
    <ProductShell product="Governance">
      <article className={s.gov}>
        <div className={s.lead}>
          <div className={s.over}>For education authorities · Fictional case walkthrough</div>
          <h1>Review evidence and record the reasons.</h1>
          <p>
            Follow a fictional home education application from intake to independent review. See what an
            officer can assess from one selected sample.
          </p>
        </div>
        <Walkthrough caption="Fictional case walkthrough" record="Case HE-104" steps={steps} />
        <p className={s.note}>
          This fictional case is separate from the restricted staff workspace. It cannot issue a decision or
          change an approval.
        </p>
        <section className={s.more} aria-label="Authority enquiries">
          <div className={s.horiz}>
            <a className={s.btn} href="mailto:hello@mylearna.com?subject=MyLearna%20Governance%20enquiry">
              Enquire about Governance
            </a>
            <p>Please leave learner names and case details out of your email.</p>
          </div>
        </section>
      </article>
    </ProductShell>
  );
}
