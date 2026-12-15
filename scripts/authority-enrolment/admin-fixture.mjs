// Run from repository root with node scripts/authority-enrolment/admin-fixture.mjs | psql -X -v ON_ERROR_STOP=1
// Empty disposable database only. Reuse the synthetic pairing schema, real permission functions and reassignment logic.
import {readFileSync} from "node:fs";
const read=path=>readFileSync(path,"utf8");
const migration=name=>read("supabase/migrations/"+name+".sql");
const reviews=migration("20261213094438_authority_governance_reviews");
const cycles=migration("20261214115827_governance_cycles");
function fn(sql,name){
 const start=sql.search(new RegExp("create (or replace )?function [^ ]+\\."+name+"\\("))+10;
 const block=sql.slice(sql.lastIndexOf("create ",start),sql.indexOf("$$;",start)+3);
 if(!block.split("\n")[0].includes("function ")||!block.split("\n")[0].includes(name))throw Error(name);
 return block;
}
const schema=read("scripts/authority-enrolment/pairing-fixture.sql").split("do $test$")[0]
 .replace(/^\\ir ..\/..\/(.*)$/m,(_,file)=>read(file));
console.log(schema,`
create role service_role;
alter table auth.users add primary key(id),add column email text;
alter table organisations add primary key(id);
alter table staff add primary key(authority_id,user_id),alter column active set default true;
alter table plans add enrolment_id uuid,add cancelled_at timestamptz,add issued int;
create table auth.mfa_factors(user_id uuid,status text);
create table assignment_events(enrolment_id uuid,revision int,registrar_id uuid,previous_officer_id uuid,new_officer_id uuid);
drop function require_admin(uuid);
drop function staff_has_access(uuid,boolean);
drop function conflicted(uuid,text,uuid);
create or replace function session_live(boolean) returns boolean language sql as $$select current_setting('fixture.live')='yes'$$;
select set_config('fixture.live','yes',true);
`,fn(reviews,"conflicted"),fn(reviews,"staff_has_access"),fn(reviews,"require_admin"),fn(reviews,"authority_reassign_enrolment"),
cycles.match(/create table authority_enrolment_private\.requirements[^;]+;/)[0],
fn(cycles,"authority_review_planning"),fn(migration("20261215160000_evidence_integrity"),"reject_evidence_change"),
migration("20261215173000_authority_administration"),read("scripts/authority-enrolment/admin-checks.sql"),"rollback;");

