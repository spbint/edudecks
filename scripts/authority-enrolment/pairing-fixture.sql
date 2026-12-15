-- Empty disposable PostgreSQL cluster only. Session and MFA checks are stubbed.
\set ON_ERROR_STOP on
begin;
create role anon;create role authenticated;create schema auth;create schema authority_enrolment_private;set search_path=authority_enrolment_private,public;
create function auth.uid() returns uuid language sql as $$select current_setting('fixture.actor')::uuid$$;
create table auth.users(id uuid,email_confirmed_at timestamptz,banned_until timestamptz);
insert into auth.users values('6b705b93-37e5-4a26-8820-828f53533ce9',now(),null);
create table organisations(id uuid,suspended_at timestamptz,verified_at timestamptz,name text);
insert into organisations values('c614c1ce-f312-4b0e-b58e-a3bec8d14437',null,now(),'Test');
create table enrolments(id uuid primary key,guardian_user_id uuid,learner_label text,claimed_at timestamptz,closed_at timestamptz,authority_id uuid,assigned_officer_id uuid,created_by uuid,guardian_email text,created_at timestamptz);
insert into enrolments values('f5a5e8d9-6eb0-435a-9910-43f86a32f2a2','6b705b93-37e5-4a26-8820-828f53533ce9','River Example',now(),null,'c614c1ce-f312-4b0e-b58e-a3bec8d14437');
create table authority_enrolment_private.staff(authority_id uuid,user_id uuid,active boolean);
create table authority_enrolment_private.review_events(enrolment_id uuid,revision int,actor uuid,actor_kind text,action text,data jsonb,request_key uuid,occurred_at timestamptz default now(),primary key(enrolment_id,revision));
create table submission_receipts(enrolment_id uuid,revision int,source text,input_hash bytea,image bytea);
create table files(enrolment_id uuid,revision int,ordinal int,kind text,content bytea);
create table alerts(enrolment_id uuid,revision int,kind text);
create function live_reviewer(uuid) returns text language sql as $$select 'guardian'$$;
create function authority_enrolment_private.staff_has_access(uuid,boolean) returns boolean language sql as $$select exists(select 1 from authority_enrolment_private.staff where user_id=auth.uid() and authority_id=$1 and active)$$;
create function conflicted(uuid,text,uuid) returns boolean language sql as $$select false$$;
create function is_active_guardian(uuid) returns boolean language sql as $$select true$$;
create table public.learners(id uuid,first_name text,surname text,family_id uuid);
create table public.family_members(family_id uuid,user_id uuid,role text);
insert into public.family_members values('f4968890-9c09-4f1a-8eda-50bec8ab7614','6b705b93-37e5-4a26-8820-828f53533ce9','parent');
insert into public.learners values('3c47083f-0549-4449-93bf-51c78f2c88b2','River','Example','f4968890-9c09-4f1a-8eda-50bec8ab7614'),('c92a40d9-9856-47b6-83f4-65553edeb474','Sky','Example','f4968890-9c09-4f1a-8eda-50bec8ab7614');
create table public.family_profiles(id uuid primary key,display_name text);insert into public.family_profiles values('f4968890-9c09-4f1a-8eda-50bec8ab7614','Fictional family');
alter table public.learners add column created_by_user_id uuid,alter column id set default gen_random_uuid();alter table authority_enrolment_private.staff add column is_registrar boolean default false;
alter table enrolments add column assignment_revision integer,add column expires_at timestamptz;
update enrolments set assigned_officer_id='c92a40d9-9856-47b6-83f4-65553edeb474';
create function session_live(boolean) returns boolean language sql as $$select true$$;
drop function live_reviewer(uuid);
drop function is_active_guardian(uuid);
create function require_admin(uuid) returns void language plpgsql as $$begin return;end$$;create table plans(id uuid);

create table family_links(enrolment_id uuid primary key,guardian_id uuid,learner_id uuid,family_id uuid);
create function public.authority_review_connection(uuid,text,uuid,uuid,text,text) returns jsonb language sql as $$select null::jsonb$$;
create function review_state(text) returns text language sql as $$select 'waiting'::text$$;

select set_config('fixture.actor','6b705b93-37e5-4a26-8820-828f53533ce9',true);
\ir ../../supabase/migrations/20261215143000_family_learner_isolation.sql

do $test$
declare
 e uuid:='f5a5e8d9-6eb0-435a-9910-43f86a32f2a2'; f uuid:='f4968890-9c09-4f1a-8eda-50bec8ab7614'; m uuid:='3c47083f-0549-4449-93bf-51c78f2c88b2'; o uuid:='c614c1ce-f312-4b0e-b58e-a3bec8d14437';
 proposal uuid; expired uuid; response jsonb;
begin
 if public.authority_review_learners(e)<>'[]'::jsonb then raise exception 'unverified access'; end if;
 begin
  perform public.authority_propose_pairing(e,f,'c92a40d9-9856-47b6-83f4-65553edeb474');
  raise exception 'sibling accepted';
 exception when sqlstate 'PT409' then null; end;
 expired:=public.authority_propose_pairing(e,f,m);
 update authority_enrolment_private.verified_pairings set proposed_at=now()-interval '8 days';
 proposal:=public.authority_propose_pairing(e,f,m);
 begin
  perform public.authority_verify_pairing(e,proposal,'ref');
  raise exception 'self approval';
 exception when insufficient_privilege then null; end;
 insert into authority_enrolment_private.staff values(o,'c92a40d9-9856-47b6-83f4-65553edeb474',true,true);
 perform set_config('fixture.actor','c92a40d9-9856-47b6-83f4-65553edeb474',true);
 response:=public.authority_pairing_queue(o);
 if jsonb_array_length(response)<>1 or response->0 ?| array['family','family_id','learner_id','guardian_id'] then raise exception 'registrar scope'; end if;
 begin
  perform public.authority_pairing_queue('dbe686f1-8808-4ce2-80c5-7d8887577564');
  raise exception 'foreign authority';
 exception when insufficient_privilege then null; end;
 begin
  perform public.authority_verify_pairing(e,expired,'ref');
  raise exception 'expired verification';
 exception when sqlstate 'PT409' then null; end;
 perform public.authority_verify_pairing(e,proposal,'ref');
 perform set_config('fixture.actor','6b705b93-37e5-4a26-8820-828f53533ce9',true);
 if public.authority_review_learners(e)<>'[]'::jsonb then raise exception 'missing consent'; end if;
 perform public.authority_review_connection(e,'connect',m,f,proposal);
 if (public.authority_review_learners(e)->0->>'id')::uuid is distinct from m then raise exception 'confirmation'; end if;
 delete from public.family_members where family_id=f;
 insert into public.family_members values(f,'6b705b93-37e5-4a26-8820-828f53533ce9','owner');
 if public.authority_review_learners(e)<>'[]'::jsonb then raise exception 'membership gap restored access'; end if;
 insert into authority_enrolment_private.review_holds(enrolment_id,reason) values(e,'fixture');
 begin
  perform public.authority_review_connection(e);
  raise exception 'held connection';
 exception when insufficient_privilege then null; end;
end $test$;
rollback;
