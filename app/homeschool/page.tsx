import Link from "next/link";
import ProductShell from "@/app/components/public/ProductShell";
import Walkthrough, { type Step } from "@/app/components/public/Walkthrough";
import s from "@/app/components/public/products.module.css";
import { captureDescription, captureFollowup, captureHeadline } from "@/app/lib/publicBrand";
import { buildPublicMetadata } from "@/app/lib/publicMetadata";
import { familyRegistrationOpen } from "@/lib/familyRegistration";

export const metadata = buildPublicMetadata({
  title: "MyLearna Homeschool | Capture everyday learning",
  description: [captureHeadline, captureFollowup, captureDescription].join(" "),
  path: "/homeschool",
});

const steps = [
  {
    label: "Today",
    title: "Make 34 with blocks",
    description:
      "Alex is exploring place value. Ask Alex to make 34, then explain what the long rods and single blocks represent.",
    status: "Maths activity",
    heading: "Today’s plan",
    text: "Build a two-digit number. How do we know the three rods are worth thirty?",
    photo: true,
  },
  {
    label: "Capture",
    title: "Keep Alex’s explanation",
    description:
      "A photo shows the blocks. The child’s own words tell you whether they understand the value of each part.",
    status: "Observation",
    heading: "Alex’s journal",
    text: "“I counted ten, twenty, thirty and put four more next to them.”",
    photo: true,
  },
  {
    label: "Portfolio",
    title: "Keep the evidence together",
    description:
      "Pair the photo with the explanation in Alex’s maths portfolio. The family can select this sample for review without including the rest of the journal.",
    status: "One work sample",
    heading: "Making 34",
    text: "Alex showed 34 using three tens and four ones. Alex counted on from thirty.",
    photo: true,
  },
  {
    label: "Report",
    title: "Describe what the sample shows",
    description:
      "Use the observation to describe the skill and plan the next step. A single example gives a starting point for further learning.",
    status: "Report excerpt",
    heading: "Number and place value",
    text: "Alex explained how to build 34 using tens and ones. Next, try 43 and discuss why switching the digits changes the value.",
  },
] as const satisfies readonly Step[];

export default function HomeschoolPage() {
  return (
    <ProductShell product="Homeschool">
      <article>
        <div className={s.lead}>
          <div className={s.over}>For families · Fictional family demo</div>
          <h1>
            {captureHeadline} {captureFollowup}
          </h1>
          <p>
            A few words about what your child did can turn a photo into a useful record. Follow Alex’s maths
            activity from the kitchen table to a report.
          </p>
        </div>
        <Walkthrough caption="Fictional family demo" record="Alex · Mathematics" steps={steps} />
        <p className={s.note}>This fictional example stays in the preview. Nothing is uploaded or sent.</p>
        <section className={s.more} aria-label="Family resources">
          <div className={s.horiz}>
            <Link className={s.btn} href="/demo?source=home-primary-demo&view=capture">
              Try a family capture
            </Link>
            <Link href="/demo?source=home-week&view=week">See Alex’s week</Link>
            <Link href="/demo?source=home-portfolio&view=portfolio">Explore the demo portfolio</Link>
            <Link href="/demo?source=home-final-demo">Start the full family demo</Link>
          </div>
          {familyRegistrationOpen() ? (
            <p>
              <Link href="/signup">Create a family account</Link> or <Link href="/login">sign in</Link>.
            </p>
          ) : (
            <p>
              New registrations remain paused ahead of the planned January 2027 Australian reopening.{" "}
              <Link href="/login">Existing families can sign in.</Link>
            </p>
          )}
          <div className={s.horiz}>
            <Link href="/learn">Learning Library</Link>
            <Link href="/homeschool-answers">Homeschool Answers</Link>
            <Link href="/pricing">Family pricing</Link>
          </div>
        </section>
      </article>
    </ProductShell>
  );
}
