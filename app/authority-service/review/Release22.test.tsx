// @vitest-environment jsdom
import {cleanup,fireEvent,render,screen} from "@testing-library/react";
import {afterEach,expect,it,vi} from "vitest";
import {Connection} from "./Connection";
import {coverage,makeRequest,withNotes} from "./Requirements";
import ReviewDesk,{type Review} from "./ReviewDesk";
import {prepareQueue} from "./queue";
const rpc=vi.hoisted(()=>vi.fn());
vi.mock("@/lib/supabaseClient",()=>({supabase:{rpc,auth:{onAuthStateChange:()=>({data:{subscription:{unsubscribe:vi.fn()}}})}}}));
vi.mock("@/app/components/MyLearnaIdentity",()=>({default:()=>null}));
afterEach(()=>{cleanup();rpc.mockReset()});
function form(){
 const f=new FormData();
 for(const [key,value] of Object.entries({number:"2",prompt:"Show addition",parent:"on",student:"on",start:"2026-11-01",end:"2026-12-15"}))f.set(key,value);
 return f;
}
const sample={observed_on:"2026-12-15",body:"Blocks",title:"Addition"};
const review={id:"test",state:"ready",role:"officer",learner:"Mia Carter",authority:"Test",version:4,enrolment_events:[],events:[
 {action:"request",version:1,data:{focus:"Maths",due:"2026-12-21",prompt:makeRequest(form())}},
 {action:"submit",version:2,data:{statement:"Original",samples:[sample]}},
 {action:"question",version:3,data:{text:"More?"}},
 {action:"reply",version:4,data:{text:"Latest"}}
]} as unknown as Review;
it("counts dated evidence and labelled reflections across a single review",()=>{
 const f=form();f.set("parentNote","Improved");f.set("studentNote","I counted");
 expect(coverage(review,{samples:[sample],statement:withNotes(f,"Yes")}).map(x=>x.met)).toEqual([true,true,true]);
 for(const item of [{...sample,observed_on:"2026-10-31"},{...sample,body:"Calendar · planned only"},{...sample,body:"Reviewed PDF"}])
  expect(coverage(review,{samples:[item]})[0].met).toBe(false);
 const next={...review,events:[...review.events,{...review.events[0],version:5}]};
 expect(coverage(next)[0].label).toMatch(/^0 of 2/);
});
it("refuses incomplete periods and keeps plain requests unchanged",()=>{
 const f=form();f.delete("end");expect(()=>makeRequest(f)).toThrow();
 f.delete("number");expect(makeRequest(f)).toBe("Show addition");
});
it("keeps closed and completed reviews out of open work",()=>{
 expect(prepareQueue([review,{...review,state:"done"},{...review,state:"closed"}],new Date()).filter(x=>x.filters.includes("outstanding"))).toHaveLength(1);
});
it("puts the latest reply before the original without hiding earlier evidence",async()=>{
 rpc.mockResolvedValueOnce({data:[review]}).mockResolvedValueOnce({data:review}).mockResolvedValue({data:{files:[]}});
 render(<ReviewDesk reviewAction={(name,args)=>rpc("authority_review_"+name,args)} userId="one" office/>);
 fireEvent.click(await screen.findByText("Mia Carter"));
 const latest=await screen.findByText("Latest");
 expect(latest.compareDocumentPosition(screen.getByText("Original"))&Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
 expect(screen.queryByText("Connect to MyLearna Homeschool")).toBeNull();
});
it("requires a verified pairing and explicit confirmation",async()=>{
 const candidate={id:"child",label:"Mia Carter",family:"Carter",familyId:"f",proposal:"version"};
 rpc.mockResolvedValueOnce({data:{candidate}})
 .mockResolvedValueOnce({data:{linked:true}}).mockResolvedValueOnce({data:{linked:true,candidate}});
 render(<Connection id="test" name="Mia Carter"/>);
 fireEvent.click(screen.getByText("Check verified connection"));
 const button=await screen.findByText("Connect existing learner");
 fireEvent.click(button);expect(rpc).toHaveBeenCalledTimes(1);
 fireEvent.click(screen.getByRole("checkbox"));fireEvent.click(button);
 expect(await screen.findByText(/Connected to Mia/)).toBeTruthy();
 expect(rpc.mock.calls[1][1]).toMatchObject({p_mode:"connect",p_child:"child",p_family:"f",p_proposal:"version"});
});
it("never suggests a guardian household or a legacy name match",async()=>{
 rpc.mockResolvedValueOnce({data:{families:[{id:"f",name:"Other family"}],candidate:{id:"x",label:"Mia Carter",family:"Other family"}}});
 render(<Connection id="test" name="Mia Carter"/>);
 fireEvent.click(screen.getByText("Check verified connection"));
 expect(await screen.findByText(/No verified connection/)).toBeTruthy();
 expect(screen.queryByText(/Other family|Create and connect|Connect existing/)).toBeNull();
});
it("revokes only the displayed connection and refreshes its state",async()=>{
 const candidate={id:"child",label:"River Example",family:"Example",familyId:"f",proposal:"v1"};
 rpc.mockResolvedValueOnce({data:{linked:true,candidate}}).mockResolvedValueOnce({error:null}).mockResolvedValueOnce({data:{linked:false,candidate:null}});
 render(<Connection id="case" name="River Example"/>);
 fireEvent.click(screen.getByText("Check verified connection"));
 fireEvent.click(await screen.findByText("Disconnect portfolio"));
 fireEvent.click(screen.getByText("Confirm disconnection"));
 expect(await screen.findByText(/No verified connection/)).toBeTruthy();
 expect(rpc.mock.calls[1]).toEqual(["authority_revoke_pairing",{p_enrolment:"case",p_proposal:"v1"}]);
});
it("does not use a planned date as proof of learning inside a requested period",()=>{
 const before=JSON.stringify(review);
 for(const body of ["Calendar · marked complete","Calendar · marked complete · planned for 2026-12-15 · checked off 2026-12-20 UTC","Calendar · planned only · planned for 2026-12-15"]){
   expect(coverage(review,{samples:[{...sample,body}]})[0].met).toBe(false);
 }
 expect(coverage(review,{samples:[{...sample,body:"Portfolio\\n\\nCounted in tens"}]})[0].met).toBe(true);
 expect(JSON.stringify(review)).toBe(before);
});
