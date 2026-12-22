import {studioHref,views,type View} from "./navigation";

export default function StudioLink({view,learner="",goal}:{view:View;learner?:string|null;goal?:string}){
 if(!learner&&view!=="week")return null;
 return <a href={studioHref(view,learner??"",goal)} style={{display:"inline-flex",alignItems:"center",justifyContent:"center",width:"fit-content",maxWidth:"100%",minHeight:44,boxSizing:"border-box",padding:"9px 15px",borderRadius:22,background:"#f0edff",color:"#443394",fontSize:15,fontWeight:700,lineHeight:1.35,textDecoration:"none",overflowWrap:"anywhere"}}>{views[view]} <span aria-hidden="true" style={{marginLeft:8}}>→</span></a>;
}
