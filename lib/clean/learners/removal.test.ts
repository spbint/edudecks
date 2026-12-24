import {it, expect} from "vitest";
import {learnerRemovalMessage as explain} from "./removal";
it("explains shared note protection",()=>expect(explain({code:"P2501"})).toContain("shared"));
it("distinguishes linked media",()=>expect(explain({code:"23514",message:"Active media assets require learner and evidence ownership."})).toContain("Keep your files"));
it("does not report unrelated data checks as media problems",()=>expect(explain({code:"23514",message:"internal"})).toContain("could not confirm"));
it("hides internal details for record conflicts",()=>expect(explain({code:"23503",message:"private row"})).not.toContain("private row"));
it("handles unknown results without prompting another deletion",()=>expect(explain(null)).toContain("Refresh My Profile"));
