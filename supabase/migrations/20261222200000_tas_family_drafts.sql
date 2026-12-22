-- Family-only, fictional Tasmania pilot. No draft text is copied into the event log.
create table authority_enrolment_private.tas_family_drafts (
 enrolment_id uuid not null references authority_enrolment_private.tas_pilot(enrolment_id) on delete cascade,
 owner_id uuid not null references auth.users(id) on delete cascade,
 revision integer not null, operation text not null check(operation in ('apply','revise')),
 stamp uuid not null default gen_random_uuid(), saved_at timestamptz not null default clock_timestamp(),
 body jsonb not null check(jsonb_typeof(body)='object' and octet_length(body::text)<=32000),
 primary key(enrolment_id,owner_id)
);
alter table authority_enrolment_private.tas_family_drafts enable row level security;
revoke all on authority_enrolment_private.tas_family_drafts from public,anon,authenticated,service_role;

create function authority_enrolment_private.clear_tas_family_drafts() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 delete from authority_enrolment_private.tas_family_drafts where enrolment_id=new.enrolment_id;
 return new;
end $$;
revoke all on function authority_enrolment_private.clear_tas_family_drafts() from public,anon,authenticated,service_role;
create trigger clear_family_draft_on_event after insert on authority_enrolment_private.tas_events
 for each row execute function authority_enrolment_private.clear_tas_family_drafts();
create trigger clear_family_draft_on_disable after update of enabled on authority_enrolment_private.tas_pilot
 for each row when (not new.enabled) execute function authority_enrolment_private.clear_tas_family_drafts();

create function public.authority_tas_family_draft(p_id uuid,p_mode text,p_expected integer,p_action text,p_stamp uuid,p_body jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid();
 current_case jsonb;
 saved authority_enrolment_private.tas_family_drafts;
begin
 if actor is null or p_id is null or p_mode is null or p_mode not in ('read','save','discard','submit')
    or p_action is null or p_action not in ('apply','revise') then raise insufficient_privilege; end if;
 -- Existing reader revalidates sessions and locks the enrolment through this transaction.
 current_case:=public.authority_tas_cases(p_id,'read',null,'{}');
 if current_case->>'role' is distinct from 'family'
    or (current_case->'actions' ? p_action) is not true then raise insufficient_privilege;end if;
 if p_expected is null or (current_case->>'revision')::integer is distinct from p_expected then
  raise exception using errcode='PT409';end if;
 select * into saved from authority_enrolment_private.tas_family_drafts
 where enrolment_id=p_id and owner_id=actor for update;
 if found and (saved.revision<>p_expected or saved.operation<>p_action) then raise exception using errcode='PT409';end if;
 if p_mode='read' then
  return jsonb_build_object('stamp',saved.stamp,'savedAt',saved.saved_at,'values',saved.body);
 end if;
 if saved.stamp is distinct from p_stamp then raise exception using errcode='PT409';end if;
 if p_mode='discard' then
  delete from authority_enrolment_private.tas_family_drafts where enrolment_id=p_id and owner_id=actor;
  return jsonb_build_object('discarded',true);
 end if;
 if jsonb_typeof(p_body) is distinct from 'object' or octet_length(p_body::text)>32000 then raise invalid_parameter_value;end if;
 if exists(select from jsonb_each(p_body) where key not in ('educators','period','background','program')
   or jsonb_typeof(value)<>'string' or length(p_body->>key)>5000) then raise invalid_parameter_value;end if;
 if p_mode='submit' then
  return public.authority_tas_cases(p_id,p_action,p_expected,p_body);
 end if;
 if not exists(select from jsonb_each_text(p_body) where btrim(value)<>'') then raise invalid_parameter_value;end if;
 insert into authority_enrolment_private.tas_family_drafts(enrolment_id,owner_id,revision,operation,body)
 values(p_id,actor,p_expected,p_action,p_body)
 on conflict(enrolment_id,owner_id) do update set stamp=gen_random_uuid(),saved_at=clock_timestamp(),body=excluded.body
 returning * into saved;
 return jsonb_build_object('stamp',saved.stamp,'savedAt',saved.saved_at);
end $$;
revoke all on function public.authority_tas_family_draft(uuid,text,integer,text,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.authority_tas_family_draft(uuid,text,integer,text,uuid,jsonb) to authenticated;
