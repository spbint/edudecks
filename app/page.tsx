import Image from "next/image";
import Link from "next/link";
import ProductShell from "@/app/components/public/ProductShell";
import s from "@/app/components/public/products.module.css";
import { placeValueAlt, placeValuePhoto, siteDescription } from "@/app/lib/publicBrand";

export default function HomePage() {
  return (
    <ProductShell>
      <section className={s.head}>
        <h1>
          Home education, <span className={s.accent}>made clearer.</span>
        </h1>
        <p>{siteDescription}</p>
      </section>
      <div className={s.pair} id="how-it-works">
        <article className={s.choice}>
          <div className={s.art}>
            <Image
              src={placeValuePhoto}
              alt={placeValueAlt}
              width={1536}
              height={1024}
              sizes="(max-width: 690px) 1px, (max-width: 1196px) 47vw, 553px"
            />
          </div>
          <div className={s.body}>
            <div className={s.over}>For families</div>
            <h2>MyLearna Homeschool</h2>
            <p>Plan your week, save work samples and build a portfolio for reporting.</p>
            <Link className={s.btn} href="/homeschool">
              Explore Homeschool
            </Link>
          </div>
        </article>
        <article className={s.choice + " " + s.gov}>
          <div className={s.art + " " + s.govart} aria-hidden="true">
            <div className={s.paper}>
              <div className={s.bar}>
                <b>Evidence review</b>
                <span className={s.status}>Sample case</span>
              </div>
              <div className={s.sample}>
                <Image src={placeValuePhoto} alt="" width={64} height={47} />
                <div>
                  <strong>Making 34</strong>
                  <small>Maths · One shared work sample</small>
                </div>
              </div>
            </div>
          </div>
          <div className={s.body}>
            <div className={s.over}>For education authorities</div>
            <h2>MyLearna Governance</h2>
            <p>Track applications, review shared evidence and record decisions.</p>
            <Link className={s.btn} href="/governance">
              Explore Governance
            </Link>
          </div>
        </article>
      </div>
    </ProductShell>
  );
}
