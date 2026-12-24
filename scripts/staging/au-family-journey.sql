-- Fictional staging rehearsal only. No persistent fixtures.
begin;
set local role authenticated;
do $test$
declare u uuid:=gen_random_uuid(); f uuid:=gen_random_uuid(); l uuid:=gen_random_uuid(); p uuid:=gen_random_uuid(); r uuid:=gen_random_uuid(); c text; j text; k text; blocked int:=0; accepted int:=0;
begin
perform set_config('request.jwt.claim.sub',u::text,true);
for c,j in select * from (values ('AU',null),('AU','CA'),('NZ','TAS'),(null,'NSW'),('AU',''),('au','WA'),('AU','tas'),('AU','WA '),(null,null)) v(x,y) loop
begin
insert into public.family_profiles(created_by_user_id,display_name,country_code,jurisdiction_code) values(u,'Fixture',c,j);
raise exception 'Invalid registration accepted';
exception when check_violation then get stacked diagnostics k=constraint_name; if k is distinct from 'mylearna_au_family_entry' then raise; end if; blocked:=blocked+1; end;
end loop;
foreach j in array array['ACT','NSW','NT','QLD','SA','VIC','WA','TAS'] loop
perform set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
insert into public.family_profiles(id,created_by_user_id,display_name,country_code,jurisdiction_code) values(gen_random_uuid(),auth.uid(),'Fictional region', 'AU',j);
accepted:=accepted+1;
end loop;
perform set_config('request.jwt.claim.sub',u::text,true);
insert into public.family_profiles(id,created_by_user_id,display_name,country_code,jurisdiction_code) values(f,u,'Fictional journey','AU','TAS');
insert into public.learners(id,family_id,first_name,created_by_user_id) values(l,f,'Test',u);
insert into public.evidence_entries(family_id,learner_id,observed_on,what_happened,created_by_user_id) values(f,l,'2027-01-12','Compared two fractions using paper strips.',u);
insert into public.reporting_periods(id,family_id,learner_id,title,starts_on,ends_on,created_by_user_id) values(p,f,l,'January','2027-01-01','2027-01-31',u);
insert into public.reports(id,family_id,learner_id,reporting_period_id,title,created_by_user_id) values(r,f,l,p,'Fictional progress',u);
insert into public.report_sections(report_id,family_id,learner_id,section_key,heading,content,created_by_user_id)
select r,f,l,'summary','Observations',what_happened,u from public.evidence_entries where family_id=f and learner_id=l;
if accepted<>8 or blocked<>9 or (select count(*) from public.report_sections where report_id=r and content='Compared two fractions using paper strips.')<>1 then raise exception 'Journey incomplete';end if;
perform set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
if exists(select from public.report_sections where report_id=r) then raise exception 'Report visible to unrelated family'; end if;
end $test$;
select '8 valid, 9 denied, report read and isolated' result;
rollback;
