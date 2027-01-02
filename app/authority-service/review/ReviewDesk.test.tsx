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
  render(<ReviewDesk reviewAction={(name,args)=>rpc("authority_review_"+name,args)} userId="one" office/>);
  expect(await screen.findByText("Test learner")).toBeTruthy();
  expect(screen.queryByText("Private family")).toBeNull();
  fireEvent.change(screen.getByRole("searchbox"),{target:{value:"North"}});
  fireEvent.focus(window);
  expect(await screen.findByText(/Review response/)).toBeTruthy();
  expect(screen.getByRole<HTMLInputElement>("searchbox").value).toBe("North");
  expect(screen.queryByText("Private family")).toBeNull();
});
it("protects drafts and clears access on a permission failure",async()=>{
  rpc.mockResolvedValueOnce({data:[row]}).mockResolvedValueOnce({data:record})
    .mockResolvedValueOnce({data:{...record,version:1,state:"waiting"}})
    .mockResolvedValue({error:{code:"42501"}});
  render(<ReviewDesk reviewAction={(name,args)=>rpc("authority_review_"+name,args)} userId="one" office/>);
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
it("opens the linked guardian question, previews a sample and reloads its receipt",async()=>{
 const id="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
 history.replaceState(null,"","#case="+id);
 const at="2026-12-15T09:00:00Z";
 const asked={...record,id,role:"guardian",version:3,state:"asked",events:[{version:3,role:"officer",action:"question",at,data:{text:"More maths?"}}]};
 let submitted=false;
 rpc.mockImplementation(async(name:string,args)=>{
   if(name==="authority_review_bundle"){
     expect(args.p_version).toBe(3);
     expect(args.p_statement).toBe("Progress");
     submitted=true;
     return {data:{version:4}};
   }
   if(name==="authority_review_files")return {data:{files:[],source:"direct"}};
   if(name==="authority_review_registration")return {data:{items:[],role:"guardian",today:"2027-01-02"}};
   return {data:submitted?{...asked,state:"ready",version:4,events:[...asked.events,{version:4,role:"guardian",at,action:"reply",data:{text:"Progress",samples:[]}}]}:asked};
 });
 try{
   render(<ReviewDesk reviewAction={(name,args)=>rpc("authority_review_"+name,args)} userId="guardian" registrations office={false}/>);
   fireEvent.change(await screen.findByLabelText("Your reply"),{target:{value:"Progress"}});
   history.replaceState(null,"","#messages");
   fireEvent(window,new HashChangeEvent("hashchange"));
   expect(screen.getByLabelText<HTMLTextAreaElement>("Your reply").value).toBe("Progress");
   fireEvent.click(screen.getByLabelText(/Attach evidence to this reply/));
   fireEvent.change(screen.getByLabelText("Sample title"),{target:{value:"Maths"}});
   fireEvent.change(screen.getByLabelText("Observation date"),{target:{value:"2026-12-15"}});
   fireEvent.change(screen.getByLabelText(/What did the learner/),{target:{value:"Counted by tens"}});
   fireEvent.click(screen.getByText("Preview submission"));
   expect(await screen.findByText("Counted by tens",{selector:"p"})).toBeTruthy();
   expect(submitted).toBe(false);
   fireEvent.click(screen.getByLabelText(/I confirm/));
   fireEvent.click(screen.getByText("Send reply with evidence"));
   expect(await screen.findByText(/Reply received · Revision 4/)).toBeTruthy();
 }finally{history.replaceState(null,"",location.pathname)}
});
it("routes family shortcuts within the same tab and keeps staff tools out of the menu",async()=>{
 history.replaceState(null,"","#messages");
 const action=async (name:string)=>({error:null,data:name==="queue"?[]:{items:[],role:"guardian",today:"2027-01-02"}});
 try{
  render(<ReviewDesk reviewAction={action} userId="family" registrations office={false}/>);
  expect(await screen.findByRole("heading",{name:"Messages"})).toBeTruthy();
  expect(screen.queryByText("Learner register")).toBeNull();
  expect(screen.queryByText("Compliance reports")).toBeNull();
  expect(screen.getByRole("link",{name:"Switch workspace"}).getAttribute("href")).toBe("/login?workspaces=1");
  history.replaceState(null,"","#registrations");
  fireEvent(window,new HashChangeEvent("hashchange"));
  expect(await screen.findByRole("heading",{name:"Registrations"})).toBeTruthy();
 }finally{history.replaceState(null,"",location.pathname)}
});
