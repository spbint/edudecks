-- Private working copies, separate from immutable evidence and notification events.
create table authority_enrolment_private.portfolio_drafts(
 enrolment_id uuid references authority_enrolment_private.enrolments(id) on delete cascade,
 guardian uuid references auth.users(id) on delete cascade,
 stamp uuid not null default gen_random_uuid(),
 context_key jsonb not null, body jsonb not null,
 saved_at timestamptz not null default clock_timestamp(),
 primary key(enrolment_id,guardian)
);
alter table authority_enrolment_private.portfolio_drafts enable row level security;
revoke all on authority_enrolment_private.portfolio_drafts from public,anon,authenticated,service_role;

create function authority_enrolment_private.clear_portfolio_draft() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 delete from authority_enrolment_private.portfolio_drafts
 where enrolment_id=(to_jsonb(new)->>tg_argv[0])::uuid;
 return new;
end $$;
revoke all on function authority_enrolment_private.clear_portfolio_draft() from public,anon,authenticated,service_role;
create trigger clear_on_review after insert on authority_enrolment_private.review_events
 for each row when (new.action in ('submit','reply')) execute function authority_enrolment_private.clear_portfolio_draft('enrolment_id');
create trigger clear_on_guardian_change after update of guardian_user_id,closed_at on authority_enrolment_private.enrolments
 for each row when(old.guardian_user_id is distinct from new.guardian_user_id or new.closed_at is not null)
 execute function authority_enrolment_private.clear_portfolio_draft('id');

create function public.authority_portfolio_draft(p_id uuid,p_mode text,p_stamp uuid,p_token jsonb,p_body jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid(); ctx jsonb; binding jsonb; item jsonb; saved authority_enrolment_private.portfolio_drafts;
begin
 if actor is null or p_id is null or p_mode is null or p_mode not in ('read','save','discard','check') then raise insufficient_privilege;end if;
 -- The context reader locks the enrolment and verifies guardian and current pairing.
 ctx:=public.authority_evidence_context(p_id);
 if ctx->>'linked' is distinct from 'true' or ctx#>>'{review,role}' is distinct from 'guardian'
 or ctx#>>'{token,pair}' is null then raise insufficient_privilege;end if;
 if p_token is distinct from ctx->'token' then raise exception using errcode='PT409';end if;
 binding:=p_token-'day'-'localDay';
 select * into saved from authority_enrolment_private.portfolio_drafts where guardian=actor and enrolment_id=p_id for update;
 if p_mode='read' then
  return jsonb_build_object('stamp',saved.stamp,'savedAt',saved.saved_at,'body',case when saved.context_key=binding then saved.body end);
 end if;
 if saved.stamp is distinct from p_stamp then raise exception using errcode='PT409';end if;
 if p_mode='discard' then
  delete from authority_enrolment_private.portfolio_drafts where guardian=actor and enrolment_id=p_id;
  return '{"discarded":true}'::jsonb;
 end if;
 if saved.stamp is not null and saved.context_key is distinct from binding then raise exception using errcode='PT409';end if;
 if p_mode='check' then return '{}'::jsonb;end if;
 if jsonb_typeof(p_body) is distinct from 'object' or octet_length(p_body::text)>40000 then raise invalid_parameter_value;end if;
 if p_body-array['chosen','statement','parentNote','studentNote']<>'{}'::jsonb
 or jsonb_typeof(p_body->'chosen') is distinct from 'array'
 or exists(select from jsonb_each(p_body) where key<>'chosen' and (jsonb_typeof(value)<>'string' or length(p_body->>key)>2000))
 then raise invalid_parameter_value;end if;
 if jsonb_array_length(p_body->'chosen')>4 or jsonb_array_length(p_body->'chosen')<>(select count(distinct value->>'id') from jsonb_array_elements(p_body->'chosen')) then raise invalid_parameter_value;end if;
 for item in select value from jsonb_array_elements(p_body->'chosen') loop
  if jsonb_typeof(item) is distinct from 'object' or item-array['id','updated_at','title','body','observed_on']<>'{}'::jsonb
  or not (item ?& array['id','updated_at','title','body','observed_on'])
  or exists(select from jsonb_each(item) where jsonb_typeof(value)<>'string')
  or length(item->>'title')>150 or length(item->>'body')>1800 then raise invalid_parameter_value;end if;
 end loop;
 insert into authority_enrolment_private.portfolio_drafts(enrolment_id,guardian,context_key,body)
 values(p_id,actor,binding,p_body)
 on conflict(enrolment_id,guardian) do update set stamp=gen_random_uuid(),saved_at=clock_timestamp(),body=excluded.body
 returning * into saved;
 return jsonb_build_object('stamp',saved.stamp,'savedAt',saved.saved_at);
end $$;
-- Keep the existing sample reader and final submission under the caller's RLS.
create function public.authority_share_saved_map(p_id uuid,p_stamp uuid,p_token jsonb,p_key uuid,p_sources jsonb,p_statement text,p_samples jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
begin
 perform public.authority_portfolio_draft(p_id,'check',p_stamp,p_token,'{}');
 return public.authority_share_evidence_map(p_id,p_token,p_key,p_sources,p_statement,p_samples);
end $$;
revoke all on function public.authority_portfolio_draft(uuid,text,uuid,jsonb,jsonb),public.authority_share_saved_map(uuid,uuid,jsonb,uuid,jsonb,text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.authority_portfolio_draft(uuid,text,uuid,jsonb,jsonb),public.authority_share_saved_map(uuid,uuid,jsonb,uuid,jsonb,text,jsonb) to authenticated;
