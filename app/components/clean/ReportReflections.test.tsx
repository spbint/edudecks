// @vitest-environment jsdom
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import ReportReflections from "./ReportReflections";
import { dictatedAttribution, dictatedHeading, openingReflections, reflectionKeys, sectionsForReport } from "@/lib/clean/reports/reflections";
import type { CleanReport, CleanReportSection } from "@/lib/clean/reports/types";
import { saveReportReflection } from "@/lib/clean/reports/client";

vi.mock("@/lib/clean/reports/client", () => ({ saveReportReflection: vi.fn() }));
afterEach(() => { cleanup(); vi.resetAllMocks(); });

const report: CleanReport = { id:"report-a", familyId:"family-a", learnerId:"learner-a", title:"Term record", status:"draft",
  reportingPeriodId:"period", createdByUserId:"owner", createdAt:null, updatedAt:null };
const learner: CleanReportSection = { id:"voice", familyId:report.familyId, reportId:report.id, learnerId:report.learnerId,
  sectionKey:reflectionKeys.learner, heading:dictatedHeading, content:"I measured it.\nThen I tried again.", sortOrder:0,
  createdByUserId:"owner", createdAt:null, updatedAt:null };
const parent = { ...learner, id:"parent", sectionKey:reflectionKeys.parent, heading:"Parent reflection", content:"More independent." };
function editor(sections: CleanReportSection[] = []) {
  const saved = vi.fn();
  render(<ReportReflections report={report} learnerName="Avery" sections={sections} onSaved={saved} onEditing={vi.fn()}/>);
  return saved;
}

describe("report draft reflections", () => {
  it("scopes both voices to the report, learner and family, orders learner first, and omits empty fields", () => {
    const sections = sectionsForReport([parent, { ...learner, familyId:"other" }, { ...learner, learnerId:"other" },
      { ...learner, reportId:"other" }, learner], report);
    expect(openingReflections(sections, "Avery")).toEqual([
      { voice:"learner", title:"In Avery’s words", text:learner.content, attribution:dictatedAttribution },
      { voice:"parent", title:"Parent reflection", text:parent.content, attribution:null },
    ]);
    expect(openingReflections([{...learner, content:" \n "}, parent],"Avery").map(s=>s.voice)).toEqual(["parent"]);
  });
  it("saves a dictated learner response verbatim without creating or changing the parent voice", async () => {
    const saved = editor([parent]); vi.mocked(saveReportReflection).mockResolvedValue(learner);
    fireEvent.click(screen.getByRole("button",{name:"+ Add a learner reflection"}));
    fireEvent.change(screen.getByRole("textbox"),{target:{value:learner.content}});
    fireEvent.click(screen.getByLabelText(dictatedAttribution));
    fireEvent.click(screen.getByRole("button",{name:"Save reflection"}));
    await waitFor(()=>expect(saved).toHaveBeenCalledWith("learner",learner));
    expect(saveReportReflection).toHaveBeenCalledWith(report,"learner",learner.content,true,undefined);
  });
  it("keeps a failed edit recoverable, permits cancellation, and removes an existing reflection explicitly", async () => {
    const saved = editor([parent]); vi.mocked(saveReportReflection).mockRejectedValueOnce(new Error("Try again")).mockResolvedValueOnce(null);
    fireEvent.click(screen.getByRole("button",{name:"Edit parent reflection"}));
    fireEvent.change(screen.getByRole("textbox"),{target:{value:"Revised observation"}});
    fireEvent.click(screen.getByRole("button",{name:"Save reflection"}));
    await screen.findByRole("alert"); expect(screen.getByRole("textbox")).toHaveProperty("value","Revised observation");
    fireEvent.click(screen.getByRole("button",{name:"Cancel"})); expect(saved).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button",{name:"Edit parent reflection"}));
    fireEvent.change(screen.getByRole("textbox"),{target:{value:""}});
    fireEvent.click(screen.getByRole("button",{name:"Remove reflection"}));
    await waitFor(()=>expect(saved).toHaveBeenCalledWith("parent",null));
  });
});
