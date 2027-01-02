"use client";

import { useState } from "react";
import { completeFamilySignOut } from "@/lib/familySignOut";
import type { EntryPrompt, Product } from "@/lib/auth/workspaceAccess";
import { GovernanceFrame, EntryPanel, DeskIcon } from "@/app/authority-service/GovernanceFrame";
import s from "./WorkspaceChoice.module.css";

const options = {
  office: { title: "Governance", icon: "office", detail: "Manage authority cases and review evidence." },
  family: { title: "Homeschool", icon: "book", detail: "Plan learning and keep your family’s records." },
  reporting: {
    title: "Family reporting",
    icon: "files",
    detail: "Respond to requests from your authority.",
  },
} as const;

export default function WorkspaceChoice({
  prompt,
  onChoose,
}: {
  prompt: EntryPrompt;
  onChoose: (selection?: Product) => void;
}) {
  const [switching, setSwitching] = useState(false);
  const [switchError, setSwitchError] = useState(false);
  async function switchAccount() {
    if (switching) return;
    setSwitching(true);
    try {
      await completeFamilySignOut();
      window.location.replace("/login");
    } catch {
      setSwitching(false);
      setSwitchError(true);
    }
  }
  if (prompt.kind === "choose")
    return (
      <GovernanceFrame shared signedIn wide>
        <section className={s.choice} aria-labelledby="workspace-title">
          <h1 id="workspace-title">Choose your workspace</h1>
          <p>Where would you like to work today?</p>
          <div className={s.tiles}>
            {prompt.products.map((product) => {
              const option = options[product];
              return (
                <button
                  key={product}
                  type="button"
                  data-product={product}
                  aria-label={option.title}
                  onClick={() => onChoose(product)}
                >
                  <span>
                    <DeskIcon name={option.icon} />
                  </span>
                  <strong>{option.title}</strong>
                  <small>{option.detail}</small>
                  <span>
                    Open workspace <DeskIcon name="arrow" />
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      </GovernanceFrame>
    );

  const problem = prompt.kind === "unavailable";
  return (
    <GovernanceFrame shared signedIn>
      <EntryPanel icon="shield" label="Account access">
        <h1>{problem ? "We couldn’t check your access" : "No workspace linked yet"}</h1>
        {problem ? (
          <p role="alert">
            Check your connection and try again. If your session has ended, sign in again.
          </p>
        ) : (
          <>
            <p>
              You’re signed in, but this account has no linked workspace. Check that you used the email
              address on your invitation.
            </p>
            <p>
              For an authority account, ask your administrator to confirm your access. If you received a
              family invitation, open its original link.
            </p>
          </>
        )}
        <button type="button" disabled={switching} onClick={() => onChoose()}>
          {problem ? "Try again" : "Check access again"}
        </button>
        <div className={s.support}>
          <button type="button" disabled={switching} onClick={switchAccount}>
            {switching ? "Signing out…" : "Use a different account"}
          </button>
          <a href="/contact" rel="noreferrer">
            Contact MyLearna
          </a>
        </div>
        {switchError && <p role="alert">Couldn’t switch accounts. Please sign out and try again.</p>}
      </EntryPanel>
    </GovernanceFrame>
  );
}
