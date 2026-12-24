-- Run on intelligence-staging only, in a fresh SQL session.
-- Reconstruct the legislative catalogue in temporary tables. No account or family rows.
-- This checks logical restoration inside one database, not a provider backup.
-- Expect exact=true on all rows. Any unexpected result aborts the transaction.
begin isolation level repeatable read;
set local search_path=pg_temp,pg_catalog;
create temporary table recovery_images(src text primary key, body jsonb not null) on commit drop;
insert into recovery_images select 'countries',jsonb_agg(to_jsonb(x)) from authority_enrolment_private.countries x;
create temporary table trial_countries (like authority_enrolment_private.countries including constraints including indexes) on commit drop;
insert into recovery_images select 'jurisdictions',jsonb_agg(to_jsonb(x)) from authority_enrolment_private.jurisdictions x;
create temporary table trial_jurisdictions (like authority_enrolment_private.jurisdictions including constraints including indexes) on commit drop;
insert into recovery_images select 'rule_packs',jsonb_agg(to_jsonb(x)) from authority_enrolment_private.rule_packs x;
create temporary table trial_rule_packs (like authority_enrolment_private.rule_packs including constraints including indexes) on commit drop;
insert into recovery_images select 'legal_sources',jsonb_agg(to_jsonb(x)) from authority_enrolment_private.legal_sources x;
create temporary table trial_legal_sources (like authority_enrolment_private.legal_sources including constraints including indexes) on commit drop;
insert into recovery_images select 'framework_sources',jsonb_agg(to_jsonb(x)) from authority_enrolment_private.framework_sources x;
create temporary table trial_framework_sources (like authority_enrolment_private.framework_sources including constraints including indexes) on commit drop;
alter table trial_jurisdictions add foreign key(country) references trial_countries(code);
alter table trial_legal_sources add foreign key(jurisdiction) references trial_jurisdictions(code),add foreign key(jurisdiction,source_id,previous_version) references trial_legal_sources(jurisdiction,source_id,version);
alter table trial_framework_sources add foreign key(jurisdiction) references trial_jurisdictions(code),add foreign key(jurisdiction,revision) references trial_rule_packs(profile,revision),add foreign key(jurisdiction,source_id,version) references trial_legal_sources(jurisdiction,source_id,version);
insert into trial_countries select r.* from recovery_images i cross join lateral jsonb_populate_recordset(null::trial_countries,i.body) r where i.src='countries';
insert into trial_jurisdictions select r.* from recovery_images i cross join lateral jsonb_populate_recordset(null::trial_jurisdictions,i.body) r where i.src='jurisdictions';
insert into trial_rule_packs select r.* from recovery_images i cross join lateral jsonb_populate_recordset(null::trial_rule_packs,i.body) r where i.src='rule_packs';
insert into trial_legal_sources select r.* from recovery_images i cross join lateral jsonb_populate_recordset(null::trial_legal_sources,i.body) r where i.src='legal_sources';
insert into trial_framework_sources select r.* from recovery_images i cross join lateral jsonb_populate_recordset(null::trial_framework_sources,i.body) r where i.src='framework_sources';
do $test$
begin
 begin
  insert into trial_framework_sources select * from trial_framework_sources limit 1;
  raise exception 'duplicate accepted';
 exception when unique_violation then null; end;
 begin
  delete from trial_rule_packs where (profile,revision) in (select jurisdiction,revision from trial_framework_sources limit 1);
  raise exception 'orphan accepted';
 exception when foreign_key_violation then null; end;
 begin
  update trial_framework_sources set version=2147483647 where (jurisdiction,revision,source_id) in (select jurisdiction,revision,source_id from trial_framework_sources limit 1);
  raise exception 'unknown source version accepted';
 exception when foreign_key_violation then null; end;
end $test$;
create temporary table trial_results on commit drop as
select 'countries' rel,count(*) rows,not exists((select * from trial_countries except all select * from authority_enrolment_private.countries) union all (select * from authority_enrolment_private.countries except all select * from trial_countries)) exact from trial_countries
union all
select 'jurisdictions' rel,count(*) rows,not exists((select * from trial_jurisdictions except all select * from authority_enrolment_private.jurisdictions) union all (select * from authority_enrolment_private.jurisdictions except all select * from trial_jurisdictions)) exact from trial_jurisdictions
union all
select 'rule_packs' rel,count(*) rows,not exists((select * from trial_rule_packs except all select * from authority_enrolment_private.rule_packs) union all (select * from authority_enrolment_private.rule_packs except all select * from trial_rule_packs)) exact from trial_rule_packs
union all
select 'legal_sources' rel,count(*) rows,not exists((select * from trial_legal_sources except all select * from authority_enrolment_private.legal_sources) union all (select * from authority_enrolment_private.legal_sources except all select * from trial_legal_sources)) exact from trial_legal_sources
union all
select 'framework_sources' rel,count(*) rows,not exists((select * from trial_framework_sources except all select * from authority_enrolment_private.framework_sources) union all (select * from authority_enrolment_private.framework_sources except all select * from trial_framework_sources)) exact from trial_framework_sources;
do $verify$
begin
 if exists (select 1 from trial_results where not exact or rows=0) then
  raise exception 'Empty or inconsistent recovery set';
 end if;
end $verify$;
select * from trial_results order by rel;
rollback;
