// @vitest-environment jsdom
import React from "react";
import {cleanup,fireEvent,render,screen} from "@testing-library/react";
import {afterEach,expect,it,vi} from "vitest";
import {Administration} from "./Administration";
const rpc=vi.hoisted(()=>vi.fn());
vi.mock("@/lib/supabaseClient",()=>({supabase:{rpc}}));
const office={id:"org",name:"Demo",admin:true};
const directory={scope:"admin",teams:[],policies:[],candidates:[],history:[],version:7,
 staff:[{id:"account",name:"Officer A",active:true,open:2,batch:"set1"},{id:"next",name:"Officer B",active:true,eligible:true,protected:true}]};
afterEach(()=>{cleanup();rpc.mockReset();vi.restoreAllMocks()});
it("displays only aggregate oversight for a supervisor",async()=>{
 rpc.mockResolvedValue({data:{scope:"team",region:"North",department:"Reviews",staff:3,open:4,handover:1}});
 render(<Administration office={{...office,admin:false}} refresh={vi.fn()}/>);
 fireEvent.click(screen.getByText("View totals"));
 await screen.findByText("North · Reviews");
 expect(screen.queryByText("Staff and permissions")).toBeNull();
});
it("requires confirmation and binds handover to the authority, count and version",async()=>{
 const confirm=vi.spyOn(window,"confirm").mockReturnValue(false);
 rpc.mockResolvedValueOnce({data:directory}).mockResolvedValueOnce({error:{code:"PT409"}});
 render(<Administration office={office} refresh={vi.fn()}/>);
 fireEvent.click(screen.getByText("Manage authority"));
 fireEvent.click(await screen.findByText("Staff and permissions"));
 fireEvent.change(screen.getByLabelText("Receiving officer"),{target:{value:"next"}});
 fireEvent.click(screen.getByText("Suspend and transfer cases"));
 expect(rpc).toHaveBeenCalledTimes(1);
 confirm.mockReturnValue(true);
 fireEvent.click(screen.getByText("Suspend and transfer cases"));
 await screen.findByText(/roster changed/);
 expect(rpc).toHaveBeenLastCalledWith("authority_administration",{p_authority_id:"org",p_command:"handover",p_data:{version:7,user:"account",to:"next",count:2,batch:"set1"}});
 expect(screen.queryByText("Officer A")).toBeNull();
});
it("clears the staff list when moving to a different authority",async()=>{
 rpc.mockResolvedValue({data:directory});
 const ui=render(<Administration office={office} refresh={vi.fn()}/>);
 fireEvent.click(screen.getByText("Manage authority"));
 await screen.findByText("Officer A");
 ui.rerender(<Administration office={{...office,id:"other"}} refresh={vi.fn()}/>);
 expect(screen.queryByText("Officer A")).toBeNull();
});

