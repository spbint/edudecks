export type Authority = {id:string; name:string; is_registrar?:boolean};
type Link = {id:string; authority_id:string; can_review?:boolean};
export type Membership = {
  authorities: Authority[];
  staff_mfa_required:boolean;
  managed_enrolments:Link[];
  guardian_enrolments:Link[];
};
export type ReviewAction = (operation:string, args:Record<string,unknown>) =>
  Promise<{data:unknown; error:null|{code:string}}>;

export function selectedAuthority(authorities:Authority[], requested?:string, saved?:string) {
  if (requested !== undefined) return authorities.find(a=>a.id===requested);
  return authorities.find(a=>a.id===saved) ?? (authorities.length===1 ? authorities[0] : undefined);
}

// null is a family workspace. Never use an authority display name as an identifier.
export function reviewScope(m:Membership, authority:string|null) {
  if (m.staff_mfa_required !== false) return null;
  if (authority===null) {
    if (!m.guardian_enrolments.length) return null;
    return {role:"guardian",ids:new Set(m.guardian_enrolments.map(e=>e.id))};
  }
  if (!m.authorities.some(a=>a.id===authority)) return null;
  const assigned=m.managed_enrolments.filter(e=>e.authority_id===authority && e.can_review===true);
  return {role:"officer",ids:new Set(assigned.map(e=>e.id))};
}

export async function runScopedReview(m:Membership, authority:string|null, op:string,
  args:Record<string,unknown>, call:ReviewAction) {
  const denied={data:null,error:{code:"42501"}};
  const scope=reviewScope(m,authority);
  if (!scope) return denied;
  if (op==="queue") {
    const result=await call("authority_review_queue",{});
    if (result.error) return result;
    if (!Array.isArray(result.data)) return denied;
    return {data:result.data.filter(row=>row.role===scope.role && scope.ids.has(row.id)),error:null};
  }
  if(op==="assessment"){
    if(!authority||scope.role!=="officer"||typeof args.p_enrolment_id!=="string"||!scope.ids.has(args.p_enrolment_id))return denied;
    const command=args.p_action??"read";
    if(command!=="read"&&command!=="record"&&command!=="question")return denied;
    return call("authority_review_assessment",{p_authority_id:authority,p_enrolment_id:args.p_enrolment_id,
      p_version:args.p_version,p_action:command,p_token:args.p_token??null,p_data:args.p_data??{},p_key:args.p_key??null});
  }
  if (!["read","files","write","planning"].includes(op) ||
      (op==="planning" && authority===null) ||
      typeof args?.p_enrolment_id!=="string" || !scope.ids.has(args.p_enrolment_id)) return denied;
  const result=await call("authority_review_"+op,args);
  if (!result.error && op==="read" && (result.data as {role?:string}|null)?.role!==scope.role) return denied;
  return result;
}
