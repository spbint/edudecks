-- One open visit series per enrolment. The current case assignment controls access.
create table authority_enrolment_private.visit_events (
 enrolment_id uuid not null references authority_enrolment_private.enrolments(id),
 revision integer not null check(revision>0),
 series integer not null,
 action text not null check(action in ('schedule','move','cancel','record','follow','resolve')),
 actor uuid not null, officer uuid not null, actor_name text not null, officer_name text not null,
 occurred timestamptz not null default clock_timestamp(),
 starts timestamptz not null, checklist text[] not null, details jsonb not null,
 primary key(enrolment_id,revision)
);
alter table authority_enrolment_private.visit_events enable row level security;
revoke all on authority_enrolment_private.visit_events from public,anon,authenticated,service_role;
create trigger preserve_visits before update or delete or truncate on authority_enrolment_private.visit_events
 for each statement execute function authority_enrolment_private.reject_evidence_change();

create function public.authority_visits(p_authority_id uuid,p_id uuid default null,p_action text default 'list',
 p_expected integer default null,p_data jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 e authority_enrolment_private.enrolments;
 prev authority_enrolment_private.visit_events;
 owner_id uuid; owner_name text; actor_name text; items text[]; answers text[];
 stamp timestamptz; series_id integer; payload jsonb; cases jsonb; open_slot boolean;
begin
 perform authority_enrolment_private.require_admin(p_authority_id);
 if p_action is null or p_action not in ('list','schedule','move','cancel','record','follow','resolve')
   or (p_action='list')<>(p_id is null) then raise invalid_parameter_value;end if;
 if p_id is not null then
   e:=authority_enrolment_private.lock_case(p_id,false);
   if e.authority_id is distinct from p_authority_id or e.claimed_at is null or e.closed_at is not null then
    raise insufficient_privilege;end if;
   owner_id:=coalesce(e.assigned_officer_id,e.created_by);
   select u.email into owner_name from authority_enrolment_private.staff s join auth.users u on u.id=s.user_id
    where s.authority_id=p_authority_id and s.user_id=owner_id and s.active and u.email_confirmed_at is not null
    and (u.banned_until is null or u.banned_until<=now())
    and not authority_enrolment_private.conflicted(e.guardian_user_id,e.guardian_email,s.user_id);
   select email into actor_name from auth.users where id=auth.uid();
   if owner_name is null or (p_action in ('record','resolve') and owner_id<>auth.uid()) then raise insufficient_privilege;end if;
   select * into prev from authority_enrolment_private.visit_events where enrolment_id=p_id order by revision desc limit 1;
   if p_expected is distinct from coalesce(prev.revision,0)
    or (p_data->>'assignment') is distinct from e.assignment_revision::text then raise exception using errcode='PT409';end if;
   open_slot:=coalesce(prev.action in ('schedule','move','follow'),false);
   if not (case
     when p_action='schedule' then prev.action is null or prev.action='resolve' or
       (prev.action in ('record','cancel') and not (prev.details ? 'plan'))
     when p_action in ('move','record') then open_slot
     when p_action='cancel' then open_slot
     else prev.action in ('record','cancel') and prev.details ? 'plan' end) then raise exception using errcode='PT409';end if;
   items:=prev.checklist;stamp:=prev.starts;series_id:=prev.series;
   if p_action in ('schedule','follow','move') then
     if coalesce(p_data->>'starts','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:00[.]000Z$' then raise invalid_parameter_value;end if;
     stamp:=(p_data->>'starts')::timestamptz;
     if stamp<now()-interval '24 hours' or stamp>now()+interval '2 years'
       or (p_action<>'schedule' and stamp<=now()) then raise invalid_parameter_value;end if;
     -- Serialise bookings across cases for one officer. Slots last one hour.
     perform pg_advisory_xact_lock(hashtextextended(owner_id::text,35));
     if exists(select 1 from authority_enrolment_private.enrolments other
       cross join lateral (select action,starts from authority_enrolment_private.visit_events where enrolment_id=other.id
         order by revision desc limit 1) last_visit
       where other.id<>p_id and other.closed_at is null and coalesce(other.assigned_officer_id,other.created_by)=owner_id
        and last_visit.action in ('schedule','move','follow') and abs(extract(epoch from stamp-last_visit.starts))<3600)
      then raise exception using errcode='PT422';end if;
     if p_action<>'move' then
       if jsonb_typeof(p_data->'items') is distinct from 'array' then raise invalid_parameter_value;end if;
       items:=array(select btrim(value) from jsonb_array_elements_text(p_data->'items'));
       if cardinality(items) not between 1 and 15 or exists(select 1 from unnest(items) i
         where i is null or length(i)>300 or i!~'[^[:space:]]') then raise invalid_parameter_value;end if;
     end if;
     if p_action='schedule' then series_id:=p_expected+1;end if;
   end if;
   if p_action='record' then
     if stamp>clock_timestamp() or jsonb_typeof(p_data->'answers') is distinct from 'array' then raise invalid_parameter_value;end if;
     answers:=array(select value from jsonb_array_elements_text(p_data->'answers'));
     if cardinality(answers)<>cardinality(items) or exists(select 1 from unnest(answers) a
        where a is null or a not in ('Observed','Follow up','Not applicable'))
       or coalesce(p_data->>'observations','')!~'[^[:space:]]' or coalesce(p_data->>'evidence','')!~'[^[:space:]]'
       or length(p_data->>'observations')>3000 or length(p_data->>'evidence')>3000 then raise invalid_parameter_value;end if;
     payload:=jsonb_build_object('answers',answers,'observations',p_data->>'observations','evidence',p_data->>'evidence');
     if 'Follow up'=any(answers) or coalesce(p_data->>'plan','')<>'' or coalesce(p_data->>'due','')<>'' then
       if coalesce(p_data->>'plan','')!~'[^[:space:]]' or length(p_data->>'plan')>1800 or
        coalesce(p_data->>'due','')!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or (p_data->>'due')::date<(now() at time zone 'UTC')::date
         then raise invalid_parameter_value;end if;
       payload:=payload||jsonb_build_object('plan',p_data->>'plan','due',p_data->>'due');
     end if;
   else
     if coalesce(p_data->>'note','')!~'[^[:space:]]' or length(p_data->>'note')>1200 then raise invalid_parameter_value;end if;
     payload:=jsonb_build_object('note',p_data->>'note');
     if p_action in ('follow','move','cancel') and prev.details ? 'plan' then
       payload:=payload||jsonb_build_object('plan',prev.details->>'plan','due',prev.details->>'due');
     end if;
   end if;
   insert into authority_enrolment_private.visit_events values
     (p_id,p_expected+1,series_id,p_action,auth.uid(),owner_id,actor_name,owner_name,clock_timestamp(),stamp,items,payload);
 end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',e1.id,'name',e1.learner_label,'assignment',e1.assignment_revision,
   'assigned',coalesce(e1.assigned_officer_id,e1.created_by)=auth.uid(),'owner',u.email,
   'history',coalesce((select jsonb_agg(to_jsonb(v)-'actor'-'officer'-'enrolment_id' order by revision desc)
    from authority_enrolment_private.visit_events v where v.enrolment_id=e1.id),'[]'::jsonb))
    order by e1.learner_label,e1.id),'[]'::jsonb) into cases
 from jsonb_to_recordset(public.authority_my_workspaces()->'managed_enrolments') m(id uuid,status text)
 join authority_enrolment_private.enrolments e1 on e1.id=m.id and e1.authority_id=p_authority_id
 left join authority_enrolment_private.staff s on s.authority_id=e1.authority_id and s.active
  and s.user_id=coalesce(e1.assigned_officer_id,e1.created_by)
 left join auth.users u on u.id=s.user_id and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<=now())
  and not authority_enrolment_private.conflicted(e1.guardian_user_id,e1.guardian_email,s.user_id)
 where m.status='active';
 return jsonb_build_object('cases',cases,'today',(now() at time zone 'UTC')::date);
end $$;
revoke all on function public.authority_visits(uuid,uuid,text,integer,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.authority_visits(uuid,uuid,text,integer,jsonb) to authenticated;
