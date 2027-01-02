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
   return {data:submitted?{...asked,state:"ready",version:4,events:[...asked.events,{version:4,role:"guardian",at,action:"reply",data:{text:"Progress",samples:[]}}]}:asked};
 });
 try{
   render(<ReviewDesk reviewAction={(name,args)=>rpc("authority_review_"+name,args)} userId="guardian" office={false}/>);
   fireEvent.change(await screen.findByLabelText("Your reply"),{target:{value:"Progress"}});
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
it("filters assigned officer work without updating a case or exposing a guardian row",async()=>{
 rpc.mockResolvedValue({data:[row,{...row,id:"other",learner:"Pending family",state:"waiting"},{...row,id:"hidden",learner:"Private",role:"guardian"}]});
 render(<ReviewDesk reviewAction={(name,args)=>rpc("authority_review_"+name,args)} userId="one" office/>);
 await screen.findByText("Test learner");
 fireEvent.click(screen.getByRole("button",{name:/My next actions/}));
 expect(screen.queryByText("Pending family")).toBeNull();
 fireEvent.click(screen.getByRole("button",{name:/Awaiting family/}));
 expect(screen.getByText("Pending family")).toBeTruthy();
 expect(screen.queryByText("Test learner")).toBeNull();
 expect(screen.queryByText("Private")).toBeNull();
 expect(rpc.mock.calls.every(([name])=>name==="authority_review_queue")).toBe(true);
});

it("retains deadline filtering and resets a search from All cases",async()=>{
  const rows=[
    row,
    {...row,id:"2",state:"waiting",learner:"Overdue learner",due:"2001-01-01"},
    {...row,id:"3",state:"ready",learner:"Response arrived"},
    {...row,id:"4",role:"guardian",learner:"Outside this role"},
  ];
  rpc.mockResolvedValue({data:rows});
  render(<ReviewDesk reviewAction={(name,args)=>rpc("authority_review_"+name,args)} userId="one" office/>);
  const heading=await screen.findByRole("heading",{name:"Evidence reviews"});
  expect(heading.closest('[data-ml-ui="officer"]')).toBeTruthy();
  const filter=screen.getByRole("combobox",{name:"Filter cases"});
  const all=screen.getByRole("button",{name:"All cases 3"});
  expect(all.getAttribute("aria-pressed")).toBe("true");
  fireEvent.change(filter,{target:{value:"late"}});
  expect(screen.getByText("Overdue learner")).toBeTruthy();
  expect(screen.queryByText("Response arrived")).toBeNull();
  fireEvent.change(screen.getByRole("searchbox"),{target:{value:"other"}});
  fireEvent.click(all);
  expect(screen.getByRole<HTMLInputElement>("searchbox").value).toBe("");
  expect(screen.getByText("Response arrived")).toBeTruthy();
  expect(screen.queryByText("Outside this role")).toBeNull();
  fireEvent.click(screen.getByRole("button",{name:"My next actions 2"}));
  expect(screen.getByRole<HTMLSelectElement>("combobox").value).toBe("action");
  expect(rpc.mock.calls.every(([name])=>name==="authority_review_queue")).toBe(true);
});

it("keeps officer controls out of family requests",async()=>{
  rpc.mockResolvedValue({data:[row,{...row,id:"2",role:"guardian",learner:"Family learner",state:"waiting"}]});
  render(<ReviewDesk reviewAction={(name,args)=>rpc("authority_review_"+name,args)} userId="family" office={false}/>);
  const learner=await screen.findByText("Family learner");
  expect(learner.closest('[data-ml-ui="family"]')).toBeTruthy();
  expect(screen.queryByRole("group",{name:"Officer workload"})).toBeNull();
  expect(screen.queryByRole("combobox",{name:"Filter cases"})).toBeNull();
  expect(screen.queryByText("Test learner")).toBeNull();
});
