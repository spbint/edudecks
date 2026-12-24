// @vitest-environment jsdom
import {it,expect,vi} from "vitest";
import {render,screen,fireEvent,cleanup} from "@testing-library/react";
import {Registrations} from "./Registration";
it("refreshes the version after verification and offers renewal approval only then",async()=>{
 const confirm=vi.spyOn(window,"confirm").mockReturnValue(true);
 const history=[{seq:1,action:"conditional",capacity:"registrar",message:"Test condition",occurred:"2026-12-24T00:00Z",deadline:"2027-01-07",valid_until:"2027-01-14"}];
 const action=vi.fn(async (_op:string,args:Record<string,unknown>)=>{
 const role="registrar";
 if(args.command==="list")return {error:null,data:{role,today:"2026-12-24",items:[{id:"fixture",name:"Test learner",authority:"Test authority",version:history.length,phase:"open",pending:"renew",outcome:"conditional",expiry:"2027-01-14",check_due:history.length===1?"2027-01-07":null}]}};
 if(args.command==="verify")history.unshift({...history[0],seq:2,action:"verify",message:String(args.message),deadline:"",valid_until:""});
 return {error:null,data:{role,reference:"fixture",history:[...history]}};
 });
 try{
 render(<Registrations visible action={action} open={()=>{}}/>);
 fireEvent.click(await screen.findByText("Test learner"));
 fireEvent.click(await screen.findByRole("button",{name:"Verify conditions"}));
 expect(screen.queryByRole("button",{name:"Approve"})).toBeNull();
 fireEvent.change(screen.getByLabelText(/Evidence checked/),{target:{value:"Reviewed the synthetic example"}});
 fireEvent.click(screen.getByRole("button",{name:"Verify conditions"}));
 await screen.findByText("Conditions verified");
 expect(action).toHaveBeenCalledWith("registration",expect.objectContaining({command:"verify",id:"fixture",version:1,message:"Reviewed the synthetic example",date:null,conditions:null}));
 expect(screen.getByRole("button",{name:"Approve"})).toBeTruthy();
 }finally{cleanup();confirm.mockRestore()}
});
