
import Demo from "./Demo";
export const dynamic="force-dynamic";
export const metadata={title:"Learning studio | MyLearna",robots:{index:false,follow:false}};
export default async function Page({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){

 const input=await searchParams;
 const query=new URLSearchParams();
 for(const key of ["studio","learner_id","learnerId","goal"]){
   const value=input[key];
   if(value!==undefined)for(const part of Array.isArray(value)?value:[value])query.append(key,part);
 }
 return <Demo key={query.toString()} query={query.toString()}/>;
}
