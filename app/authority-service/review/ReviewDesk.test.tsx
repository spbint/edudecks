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
afterEach(()=>{cleanup();rpc.mockReset();vi.restoreAllMocks();history.replaceState(null,"",location.pathname)});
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
   const discard=vi.spyOn(window,"confirm").mockReturnValue(false);
   history.replaceState(null,"","#messages");
   fireEvent(window,new HashChangeEvent("hashchange"));
   expect(discard).toHaveBeenCalled();
   expect(location.hash).toBe("#case="+id);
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
 vi.spyOn(window,"scrollTo").mockImplementation(()=>{});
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

it.each([["messages","correspondence"],["registrations","registration"]])("opens %s without reading the evidence queue",async(hash,op)=>{
 history.replaceState(null,"","#"+hash);
 const action=vi.fn(async()=>({error:null,data:{items:[],role:"guardian",today:"2027-01-03"}}));
 render(<ReviewDesk reviewAction={action} userId="family" registrations office={false}/>);
 await waitFor(()=>expect(action).toHaveBeenCalledWith(op,{command:"list"}));
 expect(action).toHaveBeenCalledTimes(1);
 expect(screen.getByRole("button",{name:"Family dashboard"})).toBeTruthy();
 expect(screen.queryByText("Back to reviews")).toBeNull();
});

it("keeps navigation while a summary is pending, ignores late results and clears a denied refresh", async()=>{
 vi.spyOn(window,"scrollTo").mockImplementation(()=>{});
 history.replaceState(null,"","#home");
 let finish!:(result:{data:unknown;error:null})=>void;
 const action=vi.fn().mockImplementationOnce(()=>new Promise(resolve=>{finish=resolve}))
   .mockResolvedValueOnce({data:{items:[],today:"2027-01-03"},error:null})
   .mockResolvedValueOnce({data:null,error:{code:"42501"}});
 render(<ReviewDesk reviewAction={action} userId="family" registrations office={false}/>);
 await screen.findByText("Checking your requests…");
 expect(screen.queryByText(/No evidence requests need/)).toBeNull();
 fireEvent.click(screen.getByRole("button",{name:"Messages"}));
 await screen.findByText("Conversations");
 finish({data:{enrolments:[{id:"a",learner_label:"Outdated",authority_name:"North"}],rows:[]},error:null});
 fireEvent.click(screen.getByRole("button",{name:"Family dashboard"}));
 await screen.findByRole("alert");
 expect(screen.queryByText("Outdated")).toBeNull();
 expect(screen.queryByText(/No evidence requests need/)).toBeNull();
 expect(action.mock.calls.map(a=>a[0])).toEqual(["family_home","correspondence","family_home"]);
});

it("takes a fictional request from officer to family, submission receipt, outcome and family review",async()=>{
 vi.spyOn(window,"scrollTo").mockImplementation(()=>{});
 const id="abcd0000-0000-4000-8000-000000000000";
 const at="2027-01-03T08:00:00Z";
 const events:{version:number;action:string;role:string;at:string;data:unknown}[]=[];
 let state="new";
 function save(action:string,role:string,next:string,data:unknown){
   events.push({version:events.length+1,action,role,at,data});
   state=next;
   return {data:{version:events.length},error:null};
 }
 rpc.mockImplementation(async(name:string,args)=>{
   if(name!=="authority_review_bundle"||state!=="waiting"||args.p_enrolment_id!==id||args.p_version!==1)throw Error("unexpected write");
   return save("submit","guardian","ready",{statement:args.p_statement,samples:[args.p_direct]});
 });
 function workspace(office:boolean,hash:string){
   history.replaceState(null,"",location.pathname+hash);
   const action=async(op:string,args:Record<string,unknown>)=>{
     const role=office?"officer":"guardian";
     const current={...row,id,role,state,version:events.length,events:[...events],enrolment_events:[]};
     switch(op){
       case "family_home": return {data:{enrolments:[{id,learner_label:row.learner,authority_name:row.authority}],rows:[current]},error:null};
       case "queue": return {data:[current],error:null};
       case "read": return {data:current,error:null};
       case "files": return {data:{files:[],source:"direct"},error:null};
       case "registration": return {data:{role,items:[],today:"2027-01-03"},error:null};
       case "write":
         if(office&&args.p_version===events.length&&args.p_enrolment_id===id){
           if(state==="new"&&args.p_action==="request")return save("request",role,"waiting",args.p_data);
           if(state==="ready"&&args.p_action==="record")return save("record",role,"done",args.p_data);
         }
     }
     return {data:null,error:{code:"42501"}};
   };
   return render(<ReviewDesk registrations office={office} userId={office?"staff":"family"} reviewAction={action}/>);
 }
 const fill=(label:string,value:string)=>fireEvent.change(screen.getByLabelText(label),{target:{value}});
 const click=(name:string)=>fireEvent.click(screen.getByRole("button",{name}));
 let view=workspace(true,"#case="+id);
 await screen.findByLabelText("Review focus");
 fill("Due date","2027-01-20");
 fill("What should the family show?","How did you use fractions?");
 click("Request evidence");
 await screen.findByText("How did you use fractions?");
 view.unmount();
 view=workspace(false,"#home");
 await screen.findByText("Evidence requested");
 expect(screen.getByRole("link",{name:/Test learner/}).getAttribute("href")).toBe("#case="+id);
 location.hash="#case="+id;
 await screen.findByText("How did you use fractions?");
 fill("What has changed and what comes next?","A shared meal");
 fill("Sample title","Pizza");
 fill("Observation date","2027-01-02");
 fill("What did the learner do?","Cut into quarters");
 click("Preview submission");
 await screen.findByText("Cut into quarters",{selector:"p"});
 expect(events).toHaveLength(1);
 fireEvent.click(screen.getByLabelText(/I confirm/));
 click("Submit evidence");
 await screen.findByText(/Evidence received · Revision 2/);
 expect(screen.getByText("Submitted")).toBeTruthy();
 click("Evidence requests");
 await screen.findByText("Requests by learner");
 expect(screen.queryByText("Ready to review")).toBeNull();
 expect(screen.getAllByText("Submitted").length).toBeGreaterThan(0);
 view.unmount();
 view=workspace(true,"#case="+id);
 await screen.findByText("Ready to review");
 expect(screen.getByText("Cut into quarters")).toBeTruthy();
 click("Record outcome");
 fill("Finding","sufficient");
 fill("Reason and next step","Four equal parts demonstrated");
 fireEvent.click(screen.getByLabelText(/I have reviewed/));
 click("Save outcome");
 await screen.findByText("Four equal parts demonstrated");
 view.unmount();
 workspace(false,"#case="+id);
 await screen.findByText("Evidence sufficient");
 expect(screen.getByText("Reviewed")).toBeTruthy();
 expect(screen.getByText("Four equal parts demonstrated")).toBeTruthy();
 expect(events.map(e=>e.action)).toEqual(["request","submit","record"]);
},15000);
