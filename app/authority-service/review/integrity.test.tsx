// @vitest-environment jsdom
import React from "react";
import {cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {afterEach,expect,it,vi} from "vitest";
import {matchesSeal,sourceLabel} from "./integrity";
import {Audit} from "./Audit";
const rpc=vi.hoisted(()=>vi.fn());
vi.mock("@/lib/supabaseClient",()=>({supabase:{rpc}}));
afterEach(()=>{cleanup();rpc.mockReset()});
it("rejects absent, mismatched and malformed seals without upgrading historical receipts",()=>{
 const digest="a".repeat(64);
 expect(matchesSeal(digest,{method:"selected",digest})).toBe(true);
 expect(matchesSeal(digest)).toBe(false);
 expect(matchesSeal(digest,{method:"legacy",digest})).toBe(false);
 expect(matchesSeal("invalid",{method:"direct",digest:"invalid"})).toBe(false);
 expect(matchesSeal("b".repeat(64),{method:"direct",digest})).toBe(false);
 expect(matchesSeal(undefined,{method:"direct",digest})).toBe(false);
 expect(matchesSeal(undefined,{method:"legacy"})).toBe(true);
 expect(sourceLabel()).toContain("unavailable");
 expect(sourceLabel({method:"selected",kinds:["portfolio","calendar"]})).toContain("Guardian-prepared");
 expect(sourceLabel({method:"uploaded"})).toContain("Guardian-supplied PDF");
});
const rows=Array.from({length:50},(_,i)=>({seq:100-i,activity:"access_files",at_time:"2026-12-15T00:00Z",revision:i+1}));
it("pages within a case and clears entries on denied refresh",async()=>{
 rpc.mockResolvedValueOnce({data:rows}).mockResolvedValueOnce({error:{message:"private"}});
 render(<Audit id="one" name="Demo"/>);
 fireEvent.click(screen.getByText(/Audit trail/));
 fireEvent.click(screen.getByText("Load activity"));
 fireEvent.click(await screen.findByText("Earlier activity"));
 await screen.findByText(/Access unavailable/);
 expect(rpc).toHaveBeenLastCalledWith("authority_review_audit",{p_enrolment_id:"one",p_before:51});
 expect(screen.queryByText(/private/)).toBeNull();
 expect(screen.queryAllByText("Submission files requested")).toHaveLength(0);
});
it("does not reuse activity when the case changes",async()=>{
 rpc.mockResolvedValueOnce({data:rows});
 const ui=render(<Audit id="one" name="Demo"/>);
 fireEvent.click(screen.getByText(/Audit trail/));
 fireEvent.click(screen.getByText("Load activity"));
 await waitFor(()=>expect(screen.queryAllByText("Submission files requested")).toHaveLength(50));
 ui.rerender(<Audit id="two" name="Demo"/>);
 expect(screen.queryAllByText("Submission files requested")).toHaveLength(0);
});
