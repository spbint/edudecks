import type { ReactNode } from "react";
import Link from "next/link";
import MyLearnaIdentity from "@/app/components/MyLearnaIdentity";
import SignInPicker from "./SignInPicker";
import s from "./products.module.css";

type Product = "Homeschool" | "Governance";

export default function ProductShell({ product, children }: { product?: Product; children: ReactNode }) {
  return (
    <div className={s.frame} data-ml-ui="public">
      <a className={s.skip} href="#main">
        Skip to content
      </a>
      <header>
        <nav className={s.wrap} aria-label="MyLearna">
          <Link href="/" aria-label="MyLearna home" className={s.brand}>
            <MyLearnaIdentity descriptor={product ?? false} />
          </Link>
          <div className={s.items}>
            <Link href="/homeschool" aria-current={product === "Homeschool" ? "page" : undefined}>
              For families
            </Link>
            <Link href="/governance" aria-current={product === "Governance" ? "page" : undefined}>
              For authorities
            </Link>
          </div>
          <SignInPicker />
        </nav>
      </header>
      <main className={s.wrap} id="main">
        {children}
      </main>
      <footer className={s.wrap}>
        <div className={s.foot}>
          <div className={s.horiz}>
            <Link href="/homeschool">Homeschool</Link>
            <Link href="/governance">Governance</Link>
          </div>
          <div className={s.horiz}>
            <Link href="/about">About</Link>
            <Link href="/contact">Contact</Link>
            <Link href="/privacy">Privacy</Link>
            <Link href="/terms">Terms</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
