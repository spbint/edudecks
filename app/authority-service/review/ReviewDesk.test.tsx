// @vitest-environment jsdom
import React from "react";
import {cleanup, fireEvent, render, screen, waitFor} from "@testing-library/react";
import {afterEach,expect,it,vi} from "vitest";
import ReviewDesk from "./ReviewDesk";
import {runScopedReview, type ReviewAction} from "../workspace";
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

it("keeps the next request draft when a completed review changes in another tab", async()=>{
  const completed={...record,state:"done",version:5};
  rpc.mockResolvedValueOnce({data:[completed]}).mockResolvedValueOnce({data:completed})
     .mockResolvedValue({data:{...record,version:6,state:"waiting"}});
  render(<ReviewDesk reviewAction={(name,args)=>rpc("authority_review_"+name,args)} userId="one" office/>);
  fireEvent.click(await screen.findByText("Test learner"));
  fireEvent.click(await screen.findByRole("button",{name:"Start another review"}));
  const field=await screen.findByLabelText<HTMLInputElement>("Review focus");
  fireEvent.change(field,{target:{value:"New review draft"}});
  fireEvent.focus(window);
  await screen.findByText("Load update");
  expect(screen.getByLabelText<HTMLInputElement>("Review focus").value).toBe("New review draft");
  expect(rpc.mock.calls.every(([name])=>["authority_review_queue","authority_review_read"].includes(name))).toBe(true);
});

// Exercise the actual role scope, forms and receipt renderer. Only the RPC
// responses are fixtures. Hosted account access is a separate check.
it("takes a repeat request through family confirmation and back to the assigned officer", async()=>{
  const at="2027-01-02T00:00:00Z";
  const id=record.id, link={id,authority_id:"north",can_review:true};
  const request={focus:"Equal groups",due:"2027-01-12",prompt:"Share one maths observation."};
  const statement="Next we will try different group sizes.";
  const sample={title:"Sorting counters",body:"The learner split 18 counters into three groups of six.",observed_on:"2027-01-01"};
  const seal="a".repeat(64);
  const prior={version:5,at,action:"record",role:"officer",data:{finding:"visit",reason:"Earlier review"}};
  const asked={version:6,at,action:"request",role:"officer",data:request};
  const shared={version:7,at,action:"submit",role:"guardian",data:{statement,samples:[sample]}};
  let version=5;
  function show(office:boolean) {
    const role=office?"officer":"guardian";
    const membership={staff_mfa_required:false,authorities:office?[{id:"north",name:"North"}]:[],
      managed_enrolments:office?[link]:[],guardian_enrolments:office?[]:[link]};
    const server:ReviewAction=async(name,args)=>{
      const state=version===5?"done":version===6?"waiting":"ready";
      const current={...record,role,state,version,events:[prior,asked,shared].filter(e=>e.version<=version),
        seals:version===7?{7:seal}:{}};
      if(name==="authority_review_queue")return {data:[current,{...current,id:"other",learner:"Not assigned"}],error:null};
      if(name==="authority_review_read")return {data:current,error:null};
      if(name==="authority_review_write"&&office&&version===5&&args.p_action==="request"){
        expect(args).toEqual({p_enrolment_id:id,p_action:"request",p_key:expect.any(String),p_version:5,p_data:request});
        version=6;
        return {data:{version},error:null};
      }
      if(name==="authority_review_files"&&args.p_revision===7)
        return {data:{files:[],source:"direct",integrity:{method:"direct",digest:seal}},error:null};
      throw Error("Unexpected operation "+name);
    };
    const scoped:ReviewAction=(op,args)=>runScopedReview(membership,office?"north":null,op,args,server);
    return render(<ReviewDesk reviewAction={scoped} userId={role} office={office}/>);
  }
  const first=show(true);
  fireEvent.click(await screen.findByText(row.learner));
  fireEvent.click(await screen.findByText("Start another review"));
  const fill=(label:string,value:string)=>fireEvent.change(screen.getByLabelText(label),{target:{value}});
  fill("Review focus",request.focus);
  fill("Due date",request.due);
  fill("What should the family show?",request.prompt);
  fireEvent.click(screen.getByRole("button",{name:"Request evidence"}));
  await screen.findByText("Awaiting evidence");
  first.unmount();

  rpc.mockImplementation(async (name,args)=>{
    expect(name).toBe("authority_review_bundle");
    expect(args).toEqual({p_enrolment_id:id,p_version:6,p_key:expect.any(String),p_statement:statement,
      p_direct:sample,p_extra:[],p_image:null,p_files:[],p_updated_at:null,p_learner_id:null,p_sample_id:null});
    version=7;
    return {data:{version},error:null};
  });
  const family=show(false);
  fireEvent.click(await screen.findByText(row.learner));
  await screen.findByText(request.prompt);
  fill("What has changed and what comes next?",statement);
  fill("Sample title",sample.title);
  fill("Observation date",sample.observed_on);
  fill("What did the learner do?",sample.body);
  fireEvent.click(screen.getByRole("button",{name:"Preview submission"}));
  const submit=await screen.findByRole("button",{name:"Submit evidence"});
  fireEvent.click(submit);
  expect(rpc).not.toHaveBeenCalled();
  fireEvent.click(screen.getByLabelText(/I confirm this is the correct learner/));
  fireEvent.click(submit);
  await screen.findByText(/Evidence received · Revision 7/);
  expect(rpc).toHaveBeenCalledTimes(1);
  expect(screen.queryByText("Record outcome")).toBeNull();
  family.unmount();

  show(true);
  fireEvent.click(await screen.findByRole("button",{name:"My next actions 1"}));
  expect(screen.queryByText("Not assigned")).toBeNull();
  fireEvent.click(screen.getByText(row.learner));
  await screen.findByText("Latest response · Revision 7");
  expect(screen.getByText(sample.body)).toBeTruthy();
  expect(screen.getByText(statement)).toBeTruthy();
  expect(screen.getByText("Stored revision verified · 7")).toBeTruthy();
  expect(screen.getByRole("button",{name:"Record outcome"})).toBeTruthy();
  expect(screen.getByText("Previous reviews")).toBeTruthy();
}, 15000);

it("withholds the response if the receipt belongs to a different revision", async()=>{
  const entry={version:7,role:"guardian",at:"2027-01-02T00:00:00Z",action:"submit",data:{statement:"Withheld",samples:[]}};
  rpc.mockResolvedValueOnce({data:[row]})
    .mockResolvedValueOnce({data:{...record,state:"ready",version:7,events:[entry],seals:{7:"a".repeat(64)}}})
    .mockResolvedValueOnce({data:{files:[],source:"direct",integrity:{method:"direct",digest:"b".repeat(64)}}});
  render(<ReviewDesk reviewAction={(name,args)=>rpc("authority_review_"+name,args)} userId="one" office/>);
  fireEvent.click(await screen.findByText(row.learner));
  expect((await screen.findByRole("alert")).textContent).toContain("could not be verified");
  expect(screen.queryByText("Withheld")).toBeNull();
  expect(screen.queryByText("Record outcome")).toBeNull();
});

it("keeps personal work separate from the authority totals and opens an assigned case", async()=>{
  const staffCase={...row,state:"ready"};
  rpc.mockImplementation(async (op:string)=>{
    if(op==="overview")return {data:{total:9,counts:{new:1,invite:0,ready:6,asked:0,waiting:2,done:0},officers:[],handover:0}};
    if(op==="queue")return {data:[staffCase,{...row,role:"guardian",learner:"Outside scope",state:"ready"}]};
    if(op==="registration")return {data:{role:"officer",items:[]}};
    if(op==="read")return {data:{...record,state:"ready"}};
    throw Error(op);
  });
  render(<ReviewDesk reviewAction={(name,args)=>rpc(name,args)} userId="officer" registrar registrations
    authority={{id:"north",name:"North"}} office/>);
  await screen.findByRole("heading",{name:"Authority dashboard"});
  expect(screen.getByText("1 ready to review · 0 new")).toBeTruthy();
  expect(await screen.findByText("Authority overview")).toBeTruthy();
  expect(screen.getByText("9")).toBeTruthy();
  fireEvent.click(screen.getByRole("button",{name:/Learner cases.*1 assigned/}));
  expect(screen.queryByText("Outside scope")).toBeNull();
  fireEvent.click(await screen.findByRole("button",{name:"Open review for Test learner"}));
  expect(await screen.findByRole("heading",{name:"Test learner"})).toBeTruthy();
  expect(rpc.mock.calls.map(([op])=>op)).not.toContain("write");
});
