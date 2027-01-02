// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import OfficeRegister from "./register";

const { open, refresh } = vi.hoisted(() => ({ open: vi.fn(), refresh: vi.fn() }));
vi.mock("./actions", () => ({ openEnrolment: open, closeEnrolment: vi.fn(), reissueInvitation: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("@/lib/supabaseClient", () => ({
  supabase: { auth: { onAuthStateChange: () => ({ data: { subscription: { unsubscribe: vi.fn() } } }) } },
}));
afterEach(cleanup);

it("keeps the server form inert, then submits private details through the hydrated action", async () => {
  const register = <OfficeRegister officerUserId="staff" authority={{ id: "district", name: "Fictional district" }} enrolments={[]} />;
  const container = document.body.appendChild(document.createElement("div"));
  container.innerHTML = renderToString(register);
  const form = container.querySelector("form")!;
  const learner = screen.getByLabelText<HTMLInputElement>("Learner name or reference");
  const email = screen.getByLabelText<HTMLInputElement>("Guardian email");
  const submit = screen.getByRole<HTMLButtonElement>("button", { name: "Create enrolment" });
  expect(form.method).toBe("post");
  expect(learner.disabled && email.disabled && submit.disabled).toBe(true);
  expect(form.querySelector("[name]")).toBeNull();

  open.mockResolvedValue({ ok: true, invitation: {
    invitation_token: "sample", expires_at: "2027-01-01T00:00:00Z",
  } });
  render(register, { container, hydrate: true });
  await waitFor(() => expect(submit.disabled).toBe(false));
  fireEvent.change(learner, { target: { value: " Learner A " } });
  fireEvent.change(email, { target: { value: "Guardian@example.test" } });
  expect(Array.from(new FormData(form).entries())).toEqual([]);
  const submitEvent = new Event("submit", { bubbles: true, cancelable: true });
  fireEvent(form, submitEvent);
  expect(submitEvent.defaultPrevented).toBe(true);
  await waitFor(() => expect(open).toHaveBeenCalledWith("district", "Learner A", "guardian@example.test", expect.any(String), false, undefined));
  expect(await screen.findByText("Activation link ready.")).toBe(document.activeElement);
  expect(refresh).toHaveBeenCalledOnce();
});

it("scopes review links to active assigned learners and keeps filtering read-only", async () => {
  open.mockClear();
  const base = {authority_id:"north", guardian_email:"test@example.test",created_at:"2026-01-01",expires_at:null};
  render(<OfficeRegister officerUserId="staff" authority={{id:"north",name:"North"}} enrolments={[
    {...base,id:"first",learner_label:"Avery",status:"active",can_review:true},
    {...base,id:"second",learner_label:"Riley",status:"active",can_review:false},
    {...base,id:"third",learner_label:"Morgan",status:"invited",can_review:true},
    {...base,id:"fourth",learner_label:"Casey",status:"closed",can_review:true},
  ]} />);
  expect(screen.getAllByRole("link",{name:/Open review/})).toHaveLength(1);
  expect(screen.getByRole("link",{name:"Add learner"}).getAttribute("href")).toBe("#new-enrolment");
  expect(screen.getByRole("link",{name:"Open review for Avery"}).getAttribute("href"))
    .toBe("/authority-service/review?authority=north#case=first");
  fireEvent.click(screen.getByRole("button",{name:"Invited 1"}));
  expect(screen.queryByText("Avery")).toBeNull();
  expect(screen.getByText("Morgan")).toBeTruthy();
  fireEvent.click(screen.getByRole("button",{name:"All records 4"}));
  fireEvent.change(screen.getByRole("searchbox"),{target:{value:"riley"}});
  expect(screen.getByText("Riley")).toBeTruthy();
  expect(screen.queryByText("Avery")).toBeNull();
  expect(open).not.toHaveBeenCalled();
});
