export type Settings=Record<string,boolean>;
export type Delta=Record<string,{before:boolean;after:boolean}>;
export type Baseline={profile:string;revision:number;mapping:number;version:number;settings:Settings;options:Record<string,string>};
export type Config=Baseline&{
 state:"ready";token:{seq:number;legislation:number;revision:number;mapping:number};
 registrar:boolean;protected:number;allowed:string[];
 staff:{id:string;email:string}[]|null;
 grants:{target:string;setting:string;expires:string}[]|null;
 pending:{seq:number;mine:boolean;reason:string;stale:boolean;delta:Delta;restore:number|null}[];
 revisions:{seq:number;settings:Settings;at:string}[];
 audit:{seq:number;actor:string;recorded_at:string;operation:string;profile:string;mapping:number;reason:string;
  proposal?:number;setting?:string;target?:string;details:{delta?:Delta}}[]|null;
};
export function compare(before:Settings,after:Settings):Delta{
 return Object.fromEntries(Object.keys(before).filter(k=>before[k]!==after[k]).map(k=>[k,{before:before[k],after:after[k]}]));
}
export function canApprove(registrar:boolean,mine:boolean,stale:boolean){
 return registrar&&!mine&&!stale;
}
export function canSubmit(reason:string){
 const n=reason.trim().length;
 return n>=8&&n<=500;
}
