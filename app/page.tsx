"use client";

import { familyRegistrationOpen } from "@/lib/familyRegistration";
import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import PublicSiteShell from "@/app/components/PublicSiteShell";
import { captureDescription, captureFollowup, captureHeadline, placeValueAlt, placeValuePhoto } from "@/app/lib/publicBrand";
import styles from "./publicCapture.module.css";

export default function HomePage() {
  const [showEntry, setShowEntry] = useState(false);
  return (
    <PublicSiteShell
      headerAction={{ label: "Sign in", href: "/login" }}
      headerPrimaryAction={{ label: "Explore MyLearna", href: "/demo?source=public-header-demo" }}
      footerPrimaryCta={{ label: "View the demo", href: "/demo?source=home-final-demo" }}
    >
      <section className={styles.hero} aria-labelledby="capture-heading">
        <div>
          <p className={styles.kicker}>For Australian homeschool families</p>
          <h1 id="capture-heading" className={styles.headline}>{captureHeadline} <span>{captureFollowup}</span></h1>
          <p className={styles.intro}>{captureDescription}</p>
          <Link className={styles.primary} href="/demo?source=home-primary-demo&view=capture">Try a family capture</Link>
          <p className={styles.fine}>Fictional family · No account needed</p>
        </div>
        <figure className={styles.plate}>
          <Image src={placeValuePhoto} alt={placeValueAlt} width={1536} height={1024}
            priority sizes="(max-width: 760px) 100vw, (max-width: 1440px) 53vw, 700px" />
          <figcaption className={styles.note} data-entry={showEntry}>
            <div aria-live="polite" aria-atomic="true">
              <strong>{showEntry ? "Portfolio entry" : "From Alex’s journal"}</strong>
              <p>{showEntry ? "Making 34 · Alex’s block model and our observation, kept together." : "Alex showed 34 using three tens and four ones."}</p>
            </div>
            <button type="button" onClick={() => setShowEntry(!showEntry)}>
              {showEntry ? "Back to the observation" : "How does this look in the portfolio?"}
            </button>
          </figcaption>
        </figure>
      </section>
      <section id="how-it-works" className={styles.strip}>
        <h2>From the kitchen table to the portfolio.</h2>
        <div>
          <p>Keep the work sample and the words that explain it. Revisit both when it’s time to describe what your child has learned.</p>
          <div style={{display:"flex",gap:"12px 24px",flexWrap:"wrap"}}>
            <a href="/learning-preview?studio=week">Try Learning Studio</a>
            <Link href="/demo?source=home-portfolio&view=portfolio">Explore the demo portfolio</Link>
          </div>
        </div>
      </section>
      {familyRegistrationOpen() ? (
        <p className={styles.launch}><Link href="/signup">Create a family account</Link> or <Link href="/login">sign in</Link>.</p>
      ) : <p className={styles.launch}>New registrations remain paused ahead of the planned January 2027 Australian reopening. <Link href="/login">Existing families can sign in.</Link></p>}
    </PublicSiteShell>
  );
}
