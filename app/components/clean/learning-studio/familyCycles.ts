import {supabase} from "@/lib/supabaseClient";
import type {CycleStore,Cycle} from "./cycles";

export function familyCycles(family_id:string,learner_id:string):CycleStore {
  const table="homeschool_goal_cycles";
  const fields="id,goal,title,measure,strategy,started,due,total,baseline,target,checks,revision,outcome,reflection";
  return {
    async list(){
      const {data,error}=await supabase.from(table).select(fields)
        .eq("family_id",family_id).eq("learner_id",learner_id).order("created_at",{ascending:false});
      if(error||!data)throw Error();
      return data as Cycle[];
    },
    async create(plan){
      const {data,error}=await supabase.from(table).insert({...plan,family_id,learner_id}).select(fields).single();
      if(error||!data)throw Error();
      return data as Cycle;
    },
    async update(cycle,change){
      const {data,error}=await supabase.from(table).update({...change,revision:cycle.revision+1})
        .eq("family_id",family_id).eq("learner_id",learner_id).eq("id",cycle.id)
        .eq("revision",cycle.revision).is("outcome",null).select(fields).single();
      if(error||!data)throw Error();
      return data as Cycle;
    }
  };
}
