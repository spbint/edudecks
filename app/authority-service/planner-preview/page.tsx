import {notFound} from "next/navigation";
import Demo from "./Demo";
export const dynamic="force-dynamic";
export const metadata={title:"Family planner | MyLearna",robots:{index:false,follow:false}};
export default function Page(){
 if(process.env.VERCEL_ENV!=="preview")notFound();
 return <Demo day={new Date().toISOString().slice(0,10)}/>;
}
