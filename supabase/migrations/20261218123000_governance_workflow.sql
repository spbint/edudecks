-- Internal work projection only. Existing commands own dispatch and all decisions.
create table authority_enrolment_private.workflow_rules (
 authority_id uuid references authority_enrolment_private.organisations(id) not null,
 revision integer not null, settings jsonb not null, changed_by uuid not null,
 changed_at timestamptz not null default now(), primary key(authority_id,revision)
);
alter table authority_enrolment_private.workflow_rules enable row level security;
revoke all on authority_enrolment_private.workflow_rules from public,anon,authenticated,service_role;

create function public.authority_workflow(p_authority_id uuid,p_expected integer default null,p_settings jsonb default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 registrar boolean; rev integer; rules jsonb; framework jsonb; k text;
 today date:=(now() at time zone 'UTC')::date;
 months integer; days integer; grace integer; lead_days integer; tasks jsonb;
begin
 perform authority_enrolment_private.require_admin(p_authority_id);
 select is_registrar into registrar from authority_enrolment_private.staff
 where authority_id=p_authority_id and user_id=auth.uid() and active;
 if registrar is null then raise insufficient_privilege;end if;
 if p_settings is not null then
   if not registrar then raise insufficient_privilege;end if;
   if jsonb_typeof(p_settings)<>'object' or octet_length(p_settings::text)>200 or
     p_settings-array['months','days','grace','lead']<>'{}'::jsonb then raise invalid_parameter_value;end if;
   foreach k in array array['months','days','grace','lead'] loop
     if jsonb_typeof(p_settings->k) is distinct from 'number' or (p_settings->>k)!~'^[1-9][0-9]{0,2}$'
       or (p_settings->>k)::integer>(case when k='months' then 36 else 365 end)
       then raise invalid_parameter_value;end if;
   end loop;
   perform pg_advisory_xact_lock(hashtextextended('workflow:'||p_authority_id::text,0));
 end if;
 select revision,settings into rev,rules from authority_enrolment_private.workflow_rules
 where authority_id=p_authority_id order by revision desc limit 1;
 rev:=coalesce(rev,0);
 if p_settings is not null then
   if rev is distinct from p_expected then raise exception using errcode='PT409';end if;
   rev:=rev+1; rules:=p_settings;
   insert into authority_enrolment_private.workflow_rules(authority_id,revision,settings,changed_by)
   values(p_authority_id,rev,rules,auth.uid());
 end if;
 select policy into framework from authority_enrolment_private.frameworks
 where authority_id=p_authority_id order by revision desc limit 1;
 months:=coalesce((rules->>'months')::int,case when framework->>'cycle'='term' then 3 else 12 end);
 days:=coalesce((rules->>'days')::int,(framework->>'days')::int,14);
 grace:=coalesce((rules->>'grace')::int,7);
 lead_days:=coalesce((rules->>'lead')::int,30);

 with cases as materialized (
   select m.id,m.learner_label,m.can_review,(e.claimed_at at time zone 'UTC')::date accepted,
     r.action review,(r.occurred_at at time zone 'UTC')::date reviewed,(r.data->>'due')::date evidence_due,
     a.action application,d.valid_until expiry,i.action intervention,i.deadline,
     v.action visit,(v.starts at time zone 'UTC')::date appointment,(v.details->>'due')::date followup
   from jsonb_to_recordset(public.authority_my_workspaces()->'managed_enrolments')
     m(id uuid,authority_id uuid,learner_label text,status text,can_review boolean)
   join authority_enrolment_private.enrolments e on e.id=m.id
   left join lateral (select action,occurred_at,data from authority_enrolment_private.review_events
     where enrolment_id=m.id order by revision desc limit 1) r on true
   left join lateral (select action from authority_enrolment_private.registration_events
     where enrolment_id=m.id and action in ('apply','renew','approve','conditional') order by seq desc limit 1) a on true
   left join lateral (select valid_until from authority_enrolment_private.registration_events
     where enrolment_id=m.id and action in ('approve','conditional') order by seq desc limit 1) d on true
   left join lateral (select action,deadline from authority_enrolment_private.registration_events
     where enrolment_id=m.id and action in ('intervene','respond','resolve') order by seq desc limit 1) i on true
   left join lateral (select action,starts,details from authority_enrolment_private.visit_events
     where enrolment_id=m.id order by revision desc limit 1) v on true
   where m.authority_id=p_authority_id and m.status='active' and (m.can_review or registrar)
 ), work as (
   select c.*,t.*,coalesce(t.due+grace<=today,false) escalated
   from cases c cross join lateral (
     select 'cycle' kind,coalesce((reviewed+make_interval(months=>months))::date,accepted) due,null::date target
     where (review is null or review='record') and not exists (
       select 1 from authority_enrolment_private.plans where enrolment_id=c.id and cancelled_at is null and issued is null)
     union all select 'planned',p.opens,p.due from authority_enrolment_private.plans p
       where p.enrolment_id=c.id and p.cancelled_at is null and p.issued is null
     union all select 'evidence',evidence_due,null where review='request'
     union all select 'assess',reviewed+days,null where review in ('submit','reply')
     union all select 'clarify',reviewed+days,null where review='question'
     union all select 'visit',appointment,null where visit in ('schedule','move','follow')
     union all select 'follow',followup,null where followup is not null
     union all select 'intervention',deadline,null where intervention='intervene'
     union all select 'response',null,null where intervention='respond'
     union all select 'prepare',expiry,null where expiry<=today+lead_days and application in ('approve','conditional')
     union all select application,expiry,null where registrar and application in ('apply','renew')
       and coalesce(intervention,'resolve')='resolve'
   ) t
 )
 select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',learner_label,'mine',can_review,
   'kind',kind,'due',due,'escalated',escalated,'target',case when kind='cycle' then greatest(today,due)+days else target end,
   'checks',case when kind='prepare' and can_review then jsonb_build_object(
     'reviewed',coalesce(review='record',false),'plan',followup is not null,
     'intervention',coalesce(intervention in ('intervene','respond'),false),'conditional',application='conditional') end)
   order by escalated desc,coalesce(due,today),learner_label,id,kind),'[]'::jsonb)
 into tasks from work where can_review or (registrar and (escalated or kind in ('apply','renew','prepare','intervention','response')));
 return jsonb_build_object('registrar',registrar,'today',today,'revision',rev,'tasks',tasks,
   'settings',jsonb_build_object('months',months,'days',days,'grace',grace,'lead',lead_days));
end $$;
revoke all on function public.authority_workflow(uuid,integer,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.authority_workflow(uuid,integer,jsonb) to authenticated;
