import {it,expect} from "vitest";
import {registrationAlerts, type FileSummary} from "./registration";
const file: FileSummary={id:"test",name:"Sample",authority:"Example",invited:false,version:1,pending:null,outcome:"approve",expiry:"2026-12-31",deadline:null,intervention:null};
it.each(["2026-12-01","2026-12-31","2027-01-01"])("withholds automatic guardian reminders on %s", day=>{
 expect(registrationAlerts(file,day,"guardian")).toEqual([]);
 expect(registrationAlerts(file,day,"officer")).toHaveLength(1);
 expect(registrationAlerts(file,day,"registrar")).toHaveLength(1);
 expect(file.expiry).toBe("2026-12-31");
});
it("preserves recorded requests and does not calculate guardian warnings",()=>{
 const request={...file,intervention:"intervene" as const,deadline:"2026-12-30"};
 expect(registrationAlerts(request,"2026-12-30","guardian")).toEqual([]);
 expect(registrationAlerts(request,"2026-12-30","officer")).toContain("Action due today");
 expect(request.deadline).toBe("2026-12-30");
});
