import Link from "next/link";
import ProductShell from "@/app/components/public/ProductShell";
import s from "@/app/components/public/products.module.css";
import { familyRegistrationOpen } from "@/lib/familyRegistration";

export default function AboutPage() {
  return (
    <ProductShell>
      <div className={s.lead}>
        <div className={s.over}>About MyLearna</div>
        <h1>What can one work sample tell us?</h1>
        <p>
          A photo of wooden blocks shows how Alex made 34. A few words from Alex explain the thinking behind
          it. That one moment can help a family plan tomorrow’s activity and an officer understand the
          evidence the family chose to share.
        </p>
      </div>
      <div className={s.pair}>
        <section className={s.choice}>
          <div className={s.body}>
            <div className={s.over}>For families</div>
            <h2>MyLearna Homeschool</h2>
            <p>
              Plan around your family’s week. Keep photos, notes and your child’s own words together so you
              can return to them when you prepare a portfolio or write a report.
            </p>
            <Link className={s.btn} href="/homeschool">
              Explore Homeschool
            </Link>
          </div>
        </section>
        <section className={s.choice + " " + s.gov}>
          <div className={s.body}>
            <div className={s.over}>For education authorities</div>
            <h2>MyLearna Governance</h2>
            <p>
              Follow an application, examine a selected sample and ask a focused question. See how the officer
              records what is known and what still needs independent review.
            </p>
            <Link className={s.btn} href="/governance">
              Explore Governance
            </Link>
          </div>
        </section>
      </div>
      <section className={s.more} aria-label="Explore the fictional examples">
        <p>
          Both walkthroughs use fictional examples. The public Governance walkthrough cannot issue a decision.
        </p>
        <div className={s.horiz}>
          <Link href="/demo?source=about-primary">Try the family demo</Link>
          <Link href="/governance#how-it-works">Follow the sample case</Link>
          <Link href="/get-started">Read the family guide</Link>
          <Link href="/contact">Contact MyLearna</Link>
        </div>
        {!familyRegistrationOpen() && (
          <p>
            New registrations are paused. <Link href="/login">Existing families can sign in.</Link>
          </p>
        )}
      </section>
    </ProductShell>
  );
}
