// @vitest-environment jsdom
import React from "react";
import {cleanup,render,screen} from "@testing-library/react";
import {afterEach,expect,it,vi} from "vitest";
import {AuthorityLinks,AuthorityNotice,useFamilyReviews} from "./FamilyAccess";
const rpc=vi.hoisted(()=>vi.fn());
vi.mock("@/lib/supabaseClient",()=>({supabase:{rpc}}));
vi.mock("@/lib/authority-enrolment/review-backend",()=>({reviewBackend:true}));
function Shell({id}:{id:string}){
 const rows=useFamilyReviews(id);
 return <><AuthorityLinks rows={rows}/><AuthorityNotice rows={rows}/></>;
}
afterEach(cleanup);
it("shows only family actions, excludes original deadlines on replies and clears on switch",async()=>{
 rpc.mockResolvedValueOnce({data:[{role:"officer",state:"waiting",learner:"Other"},{role:"guardian",state:"asked",learner:"Mia",id:"one",due:"2020-01-01"}]}).mockResolvedValue({data:[]});
 const view=render(<Shell id="parent"/>);
 expect((await screen.findByText(/Reply to officer/)).getAttribute("href")).toContain("#case=one");
 expect(screen.queryByText(/Overdue|Other/)).toBeNull();
 expect(screen.getByLabelText("1 requiring action")).toBeTruthy();
 view.rerender(<Shell id="other"/>);
 expect(screen.queryByText(/My Authority|Mia/)).toBeNull();
});
