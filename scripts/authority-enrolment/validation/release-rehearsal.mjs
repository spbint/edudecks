import {nativeDatabase} from './pg.mjs';
import {postgres} from '@embedded-postgres/linux-x64';
import {dirname} from 'node:path';
import {readFileSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
const sql=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const migrations=[
 "20261205200000_authority_managed_enrolment",
 "20261213094438_authority_governance_reviews",
 "20261214115827_governance_cycles",
 "20261215093147_connected_family_reviews",
 "20261215093347_authority_notification_worker",
 "20261215100509_guardian_connection",
 "20261215101358_guardian_connection_family_profiles",
 "20261215143000_family_learner_isolation",
 "20261215160000_evidence_integrity",
 "20261215173000_authority_administration",
 "20261216210000_governance_frameworks",
 "20261216220000_governance_registration",
 "20261216230000_governance_reporting",
 "20261218080000_governance_visits",
 "20261218093000_governance_correspondence",
 "20261218110000_governance_case_record",
 "20261218123000_governance_workflow",
 "20261218140000_governance_assurance",
 "20261220090000_governance_tas_cases",
 "20261220140000_tas_intake",
 "20261220160000_governance_case_routing",
 "20261220180000_governance_lifecycle",
 "20261220200000_governance_rules",
 "20261220220000_governance_jurisdictions",
 "20261220230000_governance_configuration",
 "20261221000000_governance_pathways",
 "20261221010000_governance_family",
 "20261221020000_governance_evidence_map",
 "20261221030000_governance_assessment",
 "20261221040000_governance_monitoring",
 "20261221050000_governance_executive",
 "20261221060000_governance_changes",
 "20261221070000_governance_surveillance",
 "20261221071000_governance_watch_targets",
 "20261221080000_governance_knowledge",
 "20261221081000_governance_manual_checks",
 "20261221090000_governance_harmonisation",
 "20261221100000_governance_australia",
 "20261221110000_governance_uk",
 "20261221120000_governance_us_oversight",
 "20261221130000_governance_us_assessment",
 "20261221140000_governance_us_notification",
 "20261221141000_governance_us_filing_sources",
 "20261221150000_governance_us_independent",
 "20261221160000_governance_us_completion",
 "20261221170000_governance_regulatory_assurance",
 "20261221180000_governance_four_frameworks",
 "20261221190000_governance_source_resilience",
 "20261221200000_governance_statutory_audit",
 "20261221210000_governance_statutory_remediation",
 "20261221220000_governance_provision_review",
 "20261221230000_governance_legislative_assurance",
 "20261221233000_governance_reviewer_readiness",
 "20261221235500_governance_legislative_currency",
 "20261221235900_governance_currency_reconciliation",
 "20261222000100_governance_source_recovery",
 "20261222090000_governance_statutory_review",
 "20261222110000_governance_release_controls"
];
let db;
try{
 db=await nativeDatabase(dirname(postgres));
 await db.exec("create schema auth;create table auth.mfa_factors(id uuid primary key,user_id uuid,status text,factor_type text);create table auth.sessions(id uuid primary key,user_id uuid,not_after timestamptz,aal text); create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,banned_until timestamptz,raw_app_meta_data jsonb,raw_user_meta_data jsonb);");
 const password=randomBytes(30).toString('hex');
 await db.exec(`create role anon nologin;create role authenticated nologin;create role service_role nologin;
 create role authenticator login noinherit nosuperuser nobypassrls password '${password}';
 grant anon,authenticated to authenticator;
 grant usage on schema auth to authenticated;
 create or replace function auth.uid() returns uuid language sql stable as $$select (nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid$$;
 create or replace function auth.jwt() returns jsonb language sql stable as $$select nullif(current_setting('request.jwt.claims',true),'')::jsonb$$;`);
 await db.exec(sql('portfolio-fixture.sql'));
 await db.exec(`create table public.family_profiles(id uuid primary key,display_name text);
 alter table public.family_members add foreign key(family_id) references public.family_profiles;
 alter table public.learners add column created_by_user_id uuid,alter column id set default gen_random_uuid(),add foreign key(family_id) references public.family_profiles;
 create table public.calendar_items(id uuid primary key,family_id uuid,learner_id uuid,updated_at timestamptz,planned_date date);`);
 for(const n of migrations){
  const src=sql('../../../supabase/migrations/'+n+'.sql');
  await db.exec(/^begin;/im.test(src)?src:'begin;\n'+src+'\ncommit;');
 }
 console.log(migrations.length+' Governance migrations applied to disposable PostgreSQL');

 for(const p of ["release-controls.sql","release-rehearsal.sql","statutory-check.sql","resilience-check.sql","regulatory-check.sql"]){await db.exec(sql(p)); console.log("PASS",p)}
} catch(e){console.error(e.message,e.detail,e.where,e.position);process.exitCode=1}finally{await db?.close()}

