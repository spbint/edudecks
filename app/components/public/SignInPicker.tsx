"use client";

import { useRef } from "react";
import Link from "next/link";
import s from "./products.module.css";

export default function SignInPicker({ staffAccess }: { staffAccess: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        className={s.btn + " " + s.line}
        onClick={() => dialog.current?.showModal()}
      >
        Sign in
      </button>
      <dialog ref={dialog} className={s.picker} aria-labelledby="workspace-title">
        <h2 id="workspace-title">Choose your workspace</h2>
        <p>Use the account you already have with your family or education authority.</p>
        <Link href="/login" prefetch={false} className={s.btn}>
          Family sign-in
        </Link>
        <div className={s.gov}>
          {staffAccess ? (
            // A full document navigation applies the authority workspace's own privacy controls.
            <a href="/authority-service/access?next=office" rel="noreferrer" className={s.btn}>
              Authority sign-in
            </a>
          ) : (
            <p>
              Authority access is restricted. <Link href="/contact">Contact MyLearna</Link> for help.
            </p>
          )}
        </div>
        <button type="button" className={s.btn + " " + s.line} onClick={() => dialog.current?.close()}>
          Close
        </button>
      </dialog>
    </>
  );
}
