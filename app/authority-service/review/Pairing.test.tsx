// @vitest-environment jsdom
import {cleanup,fireEvent,render,screen} from "@testing-library/react";
import {afterEach,expect,it,vi} from "vitest";
import {Propose,Registrar} from "./Pairing";
import {Connection} from "./Connection";
const rpc=vi.hoisted(()=>vi.fn());
vi.mock("@/lib/supabaseClient",()=>({supabase:{rpc}}));
afterEach(()=>{cleanup();rpc.mockReset()});
const row={id:"reg",authority:"Example office",learner:"River",state:"new" as const,role:"guardian" as const};
const preview={authority:row.authority,registered:"River",learner:"River",family:"Example household"};
it("previews only the current child and requires a checked proposal",async()=>{
 rpc.mockResolvedValueOnce({data:{...preview,status:"available"}}).mockResolvedValueOnce({data:"v1"}).mockResolvedValueOnce({data:{...preview,status:"pending"}});
 render(<Propose rows={[row]} family="home" learner="student"/>);
 fireEvent.click(screen.getByText(/Connect portfolio/));
 fireEvent.change(screen.getByLabelText("Authority registration"),{target:{value:"reg"}});
 fireEvent.click(screen.getByText("Check selected learner"));
 const request=await screen.findByText("Request verification");
 fireEvent.click(request);expect(rpc).toHaveBeenCalledTimes(1);
 fireEvent.click(screen.getByRole("checkbox"));fireEvent.click(request);
 expect(await screen.findByText("Awaiting registrar")).toBeTruthy();
 expect(rpc.mock.calls[1]).toEqual(["authority_propose_pairing",{p_enrolment:"reg",p_family:"home",p_child:"student"}]);
});
it("keeps a pending proposal withdrawable without a visible candidate",async()=>{
 rpc.mockResolvedValueOnce({data:{request:{id:"v1",status:"pending",expires:"2030-01-01"}}}).mockResolvedValueOnce({}).mockResolvedValueOnce({data:{linked:false}});
 render(<Connection id="reg" name="River"/>);
 fireEvent.click(screen.getByText("Check verified connection"));
 fireEvent.click(await screen.findByText("Withdraw request"));
 expect(await screen.findByText(/No verified connection/)).toBeTruthy();
 expect(rpc.mock.calls[1]).toEqual(["authority_revoke_pairing",{p_enrolment:"reg",p_proposal:"v1"}]);
});
it.each([true,false])("binds a registrar decision to the reviewed request, approval=%s",async approve=>{
 rpc.mockResolvedValueOnce({data:[{name:"River",enrolment:"reg",proposal:"v1",status:"pending"}]}).mockResolvedValueOnce({}).mockResolvedValueOnce({data:[]});
 render(<Registrar org="org"/>);
 fireEvent.click(screen.getByText("View connection requests"));
 await screen.findByText("Verify request");
 if(approve){
  fireEvent.click(screen.getByText("Verify request"));expect(rpc).toHaveBeenCalledTimes(1);
  fireEvent.change(screen.getByLabelText("Verification record reference"),{target:{value:"REC-1"}});
  fireEvent.click(screen.getByRole("checkbox"));fireEvent.click(screen.getByText("Verify request"));
 }else{
  fireEvent.click(screen.getByText("Decline request"));fireEvent.click(screen.getByText("Confirm for River"));
 }
 expect(await screen.findByText(/No current connections/)).toBeTruthy();
 expect(rpc.mock.calls[1]).toEqual([approve?"authority_verify_pairing":"authority_revoke_pairing",
  {p_enrolment:"reg",p_proposal:"v1",...(approve?{p_reference:"REC-1"}:{})}]);
});
