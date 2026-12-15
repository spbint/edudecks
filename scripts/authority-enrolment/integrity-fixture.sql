-- Disposable empty PostgreSQL cluster only. Isolates seal logic from Auth and HTTP.
\set ON_ERROR_STOP on
begin;
create role anon;
create role authenticated;
create role service_role;
create schema auth;
create function auth.uid() returns uuid language sql as $$ select null::uuid $$;
create schema authority_enrolment_private;
set local search_path=authority_enrolment_private,public;
create table verified_pairings(id uuid);
create table review_events(enrolment_id uuid,revision int,actor uuid,actor_kind text,action text,data jsonb,request_key uuid,occurred_at timestamptz default now(),primary key(enrolment_id,revision));
create table submission_receipts(enrolment_id uuid,revision int,source text,input_hash bytea,image bytea);
create table files(enrolment_id uuid,revision int,ordinal int,kind text,content bytea);
create function live_reviewer(uuid) returns text language sql as $$ select 'officer'::text $$;
-- Stub the pre-existing RPCs moved to the private schema.
create function public.authority_review_submit(uuid,integer,uuid,text,uuid,uuid,timestamptz,jsonb,text) returns jsonb language sql as $$ select null::jsonb $$;
create function public.authority_review_bundle(uuid,integer,uuid,text,uuid,uuid,timestamptz,jsonb,text,jsonb,jsonb) returns jsonb language sql as $$ select null::jsonb $$;
create function public.authority_review_share(uuid,integer,uuid,uuid,jsonb,text,jsonb,jsonb) returns jsonb language sql as $$ select null::jsonb $$;
create function public.authority_review_read(uuid) returns jsonb language sql as $$ select null::jsonb $$;
create function public.authority_review_files(uuid,integer) returns jsonb language sql as $$ select null::jsonb $$;
create function public.authority_review_receipt(uuid) returns jsonb language sql as $$ select null::jsonb $$;
create function public.authority_review_image(uuid) returns text language sql as $$ select null $$;

select set_config('fixture.id',gen_random_uuid()::text,true);
insert into review_events values(current_setting('fixture.id')::uuid,1,gen_random_uuid(),'officer','request','{}',gen_random_uuid());
\ir ../../supabase/migrations/20261215160000_evidence_integrity.sql
insert into review_events values(current_setting('fixture.id')::uuid,2,gen_random_uuid(),'guardian','submit','{"samples":[]}',gen_random_uuid());
insert into files values(current_setting('fixture.id')::uuid,2,1,'pdf','fixture');
set constraints all immediate;
do $$
declare eid uuid:=current_setting('fixture.id')::uuid;
begin
 if exists(select from revision_seals where revision=1) or (select count(*) from revision_seals where revision=2)<>1
 or (select count(*) from review_audit where activity='submit')<>1 then raise exception 'Incorrect cutover'; end if;
 perform assert_integrity(eid,null);
 begin
  update files set content='changed';
  raise exception 'File was mutable';
 exception when sqlstate 'PT409' then null; end;
 begin
  insert into files values(eid,2,2,'pdf','extra');
  raise exception 'Late file accepted';
 exception when sqlstate 'PT409' then null; end;
 begin
  delete from review_audit;
  raise exception 'Audit was mutable';
 exception when sqlstate 'PT409' then null; end;
 if has_table_privilege('authenticated','evidence_origins','select') then raise exception 'Exposed sources';end if;
end $$;
-- Simulate storage corruption exclusively in the throwaway fixture.
alter table files disable trigger preserve_revision;
update files set content='changed';
do $$
begin
 perform public.authority_review_files(current_setting('fixture.id')::uuid,2);
 raise exception 'Corrupted submission returned';
exception when sqlstate 'PT422' then null;
end $$;
rollback;
