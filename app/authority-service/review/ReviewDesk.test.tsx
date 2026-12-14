// @vitest-environment jsdom
import React from "react";
import {cleanup, fireEvent, render, screen, waitFor} from "@testing-library/react";
import {afterEach,expect,it,vi} from "vitest";
import ReviewDesk from "./ReviewDesk";
const rpc=vi.hoisted(()=>vi.fn());
vi.mock("@/lib/supabaseClient",()=>({supabase:{rpc,auth:{onAuthStateChange:()=>({data:{subscription:{unsubscribe:vi.fn()}}})}}}));
vi.mock("@/app/components/MyLearnaIdentity",()=>({default:()=>null}));
const row={id:"case",role:"officer",state:"new",learner:"Test learner",authority:"North"};
const record={...row,version:0,events:[],enrolment_events:[]};
afterEach(()=>{cleanup();rpc.mockReset()});
it("keeps roles separate and refreshes filtered results on focus",async()=>{
  const other={...row,id:"second",role:"guardian",learner:"Private family"};
  rpc.mockResolvedValueOnce({data:[row,other]}).mockResolvedValue({data:[{...row,state:"ready"},other]});
  render(<ReviewDesk userId="one" office/>);
  expect(await screen.findByText("Test learner")).toBeTruthy();
  expect(screen.queryByText("Private family")).toBeNull();
  fireEvent.change(screen.getByRole("searchbox"),{target:{value:"North"}});
  fireEvent.focus(window);
  expect(await screen.findByText(/Review response/)).toBeTruthy();
  expect(screen.getByRole<HTMLInputElement>("searchbox").value).toBe("North");
  fireEvent.click(screen.getByText("View my family requests"));
  expect(screen.getByText("Private family")).toBeTruthy();
  expect(screen.queryByText("Test learner")).toBeNull();
});
it("protects drafts and clears access on a permission failure",async()=>{
  rpc.mockResolvedValueOnce({data:[row]}).mockResolvedValueOnce({data:record})
    .mockResolvedValueOnce({data:{...record,version:1,state:"waiting"}})
    .mockResolvedValue({error:{code:"42501"}});
  render(<ReviewDesk userId="one" office/>);
  fireEvent.click(await screen.findByText("Test learner"));
  const field=await screen.findByLabelText<HTMLInputElement>("Review focus");
  fireEvent.change(field,{target:{value:"Draft"}});
  fireEvent.focus(window);
  await screen.findByText("Load update");
  expect(field.value).toBe("Draft");
  fireEvent.focus(window);
  await waitFor(()=>expect(screen.queryByText("Test learner")).toBeNull());
  expect(screen.getByRole("alert")).toBeTruthy();
});
