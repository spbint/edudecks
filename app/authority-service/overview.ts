type Roster = {
  staff:{id:string;name:string}[];
  cases:{officer:string;state:string}[];
};
const stages = ["invite","new","waiting","asked","ready","done"] as const;
type Stage = typeof stages[number];

// Only return counts and authorised staff labels. Learner identifiers stay on the server.
export function summariseRoster(roster:Roster) {
  const counts={invite:0,new:0,waiting:0,asked:0,ready:0,done:0};
  const staff=new Map(roster.staff.map(s=>[s.id,{name:s.name,files:0,ready:0}]));
  let handover=0;
  for(const item of roster.cases){
    if(!stages.some(stage=>stage===item.state)) throw Error("Unknown review stage");
    counts[item.state as Stage]++;
    const owner=staff.get(item.officer);
    if(!owner){handover++;continue}
    owner.files++;
    if(item.state==="ready")owner.ready++;
  }
  return {counts,total:roster.cases.length,handover,
    officers:Array.from(staff.values()).sort((a,b)=>b.ready-a.ready||b.files-a.files||a.name.localeCompare(b.name))};
}
export type OverviewData=ReturnType<typeof summariseRoster>;
