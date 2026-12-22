import {notFound} from "next/navigation";
import Demo from "./Demo";
export const dynamic="force-dynamic";
export const metadata={title:"Learning portfolio | MyLearna",robots:{index:false,follow:false}};
export default function Page(){
 if(process.env.VERCEL_ENV!=="preview")notFound();
 return <Demo/>;
}
