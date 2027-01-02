import Link from "next/link";
import ProductShell from "@/app/components/public/ProductShell";
import s from "@/app/components/public/products.module.css";

export default function ContactContent({ status }: { status: "email" | "shared" | "direct" }) {
  return (
    <ProductShell>
      <div className={s.lead}>
        <div className={s.over}>Contact MyLearna</div>
        <h1>How can we help?</h1>
        <p>
          Email <a href="mailto:hello@mylearna.com">hello@mylearna.com</a> about either product. You can copy
          the address or open a draft below. You choose when to send it.
        </p>
        <p>Please leave out children’s names, case details, learning records, passwords and sign-in codes.</p>
      </div>
      <div className={s.pair}>
        <section className={s.choice}>
          <div className={s.body}>
            <div className={s.over}>For families</div>
            <h2>Homeschool support</h2>
            <p>Get help with family access, learning notes, portfolios or reports.</p>
            <a className={s.btn} href="mailto:hello@mylearna.com?subject=MyLearna%20Homeschool%20support">
              Email about Homeschool
            </a>
          </div>
        </section>
        <section className={s.choice + " " + s.gov}>
          <div className={s.body}>
            <div className={s.over}>For education authorities</div>
            <h2>Governance enquiries</h2>
            <p>Ask about application reviews, evidence requests or access for your team.</p>
            <a className={s.btn} href="mailto:hello@mylearna.com?subject=MyLearna%20Governance%20enquiry">
              Email about Governance
            </a>
          </div>
        </section>
      </div>
      <section className={s.more} aria-label="Help and examples">
        <p>If you need a reply, email us directly. Problem reports do not include your email address.</p>
        {status === "shared" && <p>Problem reports are addressed to the same inbox.</p>}
        {status === "email" && <p>In-app reporting is unavailable here. Please use the email links above.</p>}
        <div className={s.horiz}>
          <Link href="/get-started#help">Family help</Link>
          <Link href="/demo?source=contact-primary">Try the family demo</Link>
          <Link href="/governance#how-it-works">Follow the sample case</Link>
        </div>
      </section>
    </ProductShell>
  );
}
