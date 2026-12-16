-- Requires 2.3 and 2.4. No administrative rights are backfilled.
create table authority_enrolment_private.teams(
 authority_id uuid references authority_enrolment_private.organisations(id),
 id uuid default gen_random_uuid(), region text not null, department text not null,
 primary key(authority_id,id), check(length(btrim(region)) between 1 and 80),
 check(length(btrim(department)) between 1 and 80)
);
create unique index unique_unit on authority_enrolment_private.teams(authority_id,lower(region),lower(department));
alter table authority_enrolment_private.staff
 add column team_id uuid,
 add column manages_staff boolean not null default false,
 add column supervises boolean not null default false,
 add foreign key(authority_id,team_id) references authority_enrolment_private.teams(authority_id,id),
 add check(not manages_staff or is_registrar),
 add check(not supervises or team_id is not null);

-- Pre-clear named identities out of band. Activation never searches Auth by email.
create table authority_enrolment_private.staff_clearances(
 authority_id uuid references authority_enrolment_private.organisations(id),
 user_id uuid references auth.users(id) on delete cascade,
 approved_by uuid not null, expires_at timestamptz not null,
 primary key(authority_id,user_id),check(user_id<>approved_by)
);
create table authority_enrolment_private.admin_history(
 seq bigint generated always as identity primary key, authority_id uuid not null,
 actor uuid, operation text not null, subject uuid, details jsonb not null,
 occurred_at timestamptz not null default clock_timestamp()
);
create index admin_activity on authority_enrolment_private.admin_history(authority_id,seq desc);
create trigger preserve_admin_history before update or delete or truncate
 on authority_enrolment_private.admin_history for each statement
 execute function authority_enrolment_private.reject_evidence_change();
alter table authority_enrolment_private.teams enable row level security;
alter table authority_enrolment_private.staff_clearances enable row level security;
alter table authority_enrolment_private.admin_history enable row level security;
revoke all on authority_enrolment_private.teams,authority_enrolment_private.staff_clearances,
 authority_enrolment_private.admin_history from public,anon,authenticated,service_role;

create function authority_enrolment_private.log_staff()
returns trigger language plpgsql security definer set search_path='' as $$
declare r authority_enrolment_private.staff;
begin
 if tg_op='DELETE' then r:=old; else r:=new; end if;
 insert into authority_enrolment_private.admin_history(authority_id,actor,operation,subject,details)
 values(r.authority_id,auth.uid(),'staff_'||lower(tg_op),r.user_id,
 jsonb_build_object('before',case when tg_op<>'INSERT' then to_jsonb(old) end,
 'after',case when tg_op<>'DELETE' then to_jsonb(new) end));
 return null;
end $$;
create trigger staff_history after insert or update or delete on authority_enrolment_private.staff
 for each row execute function authority_enrolment_private.log_staff();
revoke all on function authority_enrolment_private.log_staff() from public,anon,authenticated,service_role;

-- Server-rendered navigation. All actions re-authorise independently.
create function public.authority_admin_offices()
returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',o.id,'name',o.name,'admin',s.manages_staff)
 order by o.name,o.id),'[]') from authority_enrolment_private.staff s
 join authority_enrolment_private.organisations o on o.id=s.authority_id
 where s.user_id=auth.uid() and s.active and (s.manages_staff or s.supervises)
 and authority_enrolment_private.staff_has_access(o.id,true)
$$;

-- Retain existing schedule, template reading and cancellation behaviour.
alter function public.authority_review_planning(uuid,text,jsonb) set schema authority_enrolment_private;
revoke all on function authority_enrolment_private.authority_review_planning(uuid,text,jsonb)
 from public,anon,authenticated,service_role;
create function public.authority_review_planning(p_enrolment_id uuid,p_command text default 'read',p_data jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if p_command is null or p_command not in ('read','schedule','cancel') then raise insufficient_privilege; end if;
 return authority_enrolment_private.authority_review_planning(p_enrolment_id,p_command,p_data);
end $$;

create function public.authority_administration(p_authority_id uuid,p_command text default 'read',p_data jsonb default '{}')
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare
 me authority_enrolment_private.staff; target uuid; dest uuid; unit uuid;
 prior authority_enrolment_private.staff; assigned record;
 v_region text; dept text; jurisdiction_name text; area text; wording text;
 batch text:=''; moved int:=0; pending int:=0; version bigint; audit_data jsonb:='{}';
begin
 if p_authority_id is null or p_command is null or jsonb_typeof(p_data) is distinct from 'object' then raise invalid_parameter_value; end if;
 perform authority_enrolment_private.require_admin(p_authority_id);
 if p_command<>'read' then
  perform pg_advisory_xact_lock(hashtextextended('staff:'||p_authority_id::text,0));
 end if;
 select * into me from authority_enrolment_private.staff where user_id=auth.uid() and authority_id=p_authority_id and active;
 if not found or not (me.manages_staff or me.supervises) then raise insufficient_privilege; end if;
 if not me.manages_staff then
  if p_command<>'read' then raise insufficient_privilege; end if;
  return (select jsonb_build_object('scope','team','region',t.region,'department',t.department,
   'staff',count(distinct s.user_id) filter(where s.active),
   'open',count(e.id),'handover',count(e.id) filter(where not s.active))
   from authority_enrolment_private.teams t
   join authority_enrolment_private.staff s on s.authority_id=t.authority_id and s.team_id=t.id
   left join authority_enrolment_private.enrolments e on e.authority_id=t.authority_id
    and coalesce(e.assigned_officer_id,e.created_by)=s.user_id and e.closed_at is null
    and not exists(select from authority_enrolment_private.review_holds h where h.enrolment_id=e.id)
    and not authority_enrolment_private.conflicted(e.guardian_user_id,e.guardian_email,auth.uid())
   where t.id=me.team_id and t.authority_id=p_authority_id group by t.region,t.department);
 end if;
 if p_command<>'read' then
  select coalesce(max(seq),0) into version from authority_enrolment_private.admin_history where authority_id=p_authority_id;
  if (p_data->>'version')::bigint is distinct from version then raise exception using errcode='PT409',message='Refresh the roster.'; end if;
  if p_command='team' then
   v_region:=btrim(p_data->>'region');dept:=btrim(p_data->>'department');
   insert into authority_enrolment_private.teams(authority_id,region,department) values(p_authority_id,v_region,dept) returning id into target;
  elsif p_command='publish' then
   jurisdiction_name:=btrim(p_data->>'jurisdiction');area:=btrim(p_data->>'focus');wording:=btrim(p_data->>'prompt');
   if coalesce(length(jurisdiction_name),0) not between 1 and 100 or coalesce(length(area),0) not between 1 and 80
    or coalesce(length(wording),0) not between 1 and 800 then raise invalid_parameter_value; end if;
   insert into authority_enrolment_private.requirements(authority_id,jurisdiction,focus,prompt,created_by)
    values(p_authority_id,jurisdiction_name,area,wording,auth.uid()) returning id into target;
  elsif p_command in ('activate','assign','suspend','handover') then
   target:=(p_data->>'user')::uuid;
   if target is null or target=auth.uid() then raise insufficient_privilege; end if;
   select * into prior from authority_enrolment_private.staff where user_id=target and authority_id=p_authority_id for update;
   if prior.is_registrar or (prior.user_id is null and p_command<>'activate') then raise insufficient_privilege; end if;
   if p_command in ('activate','assign') then
    unit:=(p_data->>'team')::uuid;
    if unit is null or coalesce(p_data->>'role','') not in ('officer','supervisor') then raise invalid_parameter_value; end if;
    if p_command='activate' then
     if prior.active or exists(select from authority_enrolment_private.enrolments e where e.authority_id=p_authority_id
      and e.closed_at is null and (coalesce(e.assigned_officer_id,e.created_by)=target
       or authority_enrolment_private.conflicted(e.guardian_user_id,e.guardian_email,target))) then raise insufficient_privilege; end if;
     delete from authority_enrolment_private.staff_clearances c where c.user_id=target and c.authority_id=p_authority_id
      and c.expires_at>clock_timestamp() and c.approved_by<>auth.uid()
      and exists(select from auth.users u where u.id=target and u.email_confirmed_at is not null
       and (u.banned_until is null or u.banned_until<=now()))
      and exists(select from auth.mfa_factors f where f.user_id=target and f.status='verified');
     if not found then raise insufficient_privilege; end if;
     if prior.user_id is null then
      insert into authority_enrolment_private.staff(authority_id,user_id,team_id,supervises)
       values(p_authority_id,target,unit,p_data->>'role'='supervisor');
     end if;
    elsif prior.active is not true then raise insufficient_privilege;
    end if;
    if prior.user_id is not null then
     update authority_enrolment_private.staff set team_id=unit,supervises=p_data->>'role'='supervisor',active=true
       where authority_id=p_authority_id and user_id=target;
    end if;
   else
    if prior.active then
     update authority_enrolment_private.staff set active=false,supervises=false where authority_id=p_authority_id and user_id=target;
     delete from authority_enrolment_private.staff_clearances where authority_id=p_authority_id and user_id=target;
    elsif p_command='suspend' then raise insufficient_privilege; end if;
    if p_command='handover' then
     dest:=(p_data->>'to')::uuid;
     if dest is null or dest in (target,auth.uid()) then raise insufficient_privilege; end if;
     for assigned in select e.id,e.assignment_revision from authority_enrolment_private.enrolments e
      where e.authority_id=p_authority_id and coalesce(e.assigned_officer_id,e.created_by)=target
       and e.closed_at is null order by e.id for update loop
      batch:=batch||assigned.id::text||':'||assigned.assignment_revision::text||';';
      perform public.authority_reassign_enrolment(assigned.id,dest,assigned.assignment_revision);
      moved:=moved+1;
      select pending+count(*) into pending from authority_enrolment_private.plans p
       where p.enrolment_id=assigned.id and p.cancelled_at is null and p.issued is null;
     end loop;
     if moved=0 or encode(sha256(convert_to(batch,'UTF8')),'hex') is distinct from p_data->>'batch' or moved is distinct from (p_data->>'count')::int then raise exception using errcode='PT409',message='Workload changed.';end if;
     audit_data:=jsonb_build_object('recipient',dest,'moved',moved,'schedules',pending);
    end if;
   end if;
  else raise invalid_parameter_value; end if;
  insert into authority_enrolment_private.admin_history(authority_id,actor,operation,subject,details)
   values(p_authority_id,auth.uid(),p_command,target,audit_data);
 end if;
 return jsonb_build_object('scope','admin','moved',moved,'pending',pending,
 'version',(select coalesce(max(seq),0) from authority_enrolment_private.admin_history where authority_id=p_authority_id),
 'teams',coalesce((select jsonb_agg(jsonb_build_object('id',id,'region',region,'department',department) order by region,department)
   from authority_enrolment_private.teams where authority_id=p_authority_id),'[]'),
 'staff',coalesce((select jsonb_agg(jsonb_build_object('id',s.user_id,'name',u.email,'active',s.active,
  'protected',s.is_registrar,'team',s.team_id,'role',case when s.supervises then 'supervisor' else 'officer' end,
  'eligible',s.active and s.user_id<>auth.uid() and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<=now())
   and exists(select from auth.mfa_factors f where f.user_id=s.user_id and f.status='verified'),
  'batch',(select encode(sha256(convert_to(string_agg(e.id::text||':'||e.assignment_revision::text||';','' order by e.id),'UTF8')),'hex')
   from authority_enrolment_private.enrolments e where e.authority_id=p_authority_id and e.closed_at is null
    and coalesce(e.assigned_officer_id,e.created_by)=s.user_id and not exists(select from authority_enrolment_private.review_holds h where h.enrolment_id=e.id)
    and not authority_enrolment_private.conflicted(e.guardian_user_id,e.guardian_email,auth.uid())),
  'open',(select count(*) from authority_enrolment_private.enrolments e where e.authority_id=p_authority_id and e.closed_at is null
   and coalesce(e.assigned_officer_id,e.created_by)=s.user_id and not exists(select from authority_enrolment_private.review_holds h where h.enrolment_id=e.id)
   and not authority_enrolment_private.conflicted(e.guardian_user_id,e.guardian_email,auth.uid()))) order by u.email)
  from authority_enrolment_private.staff s join auth.users u on s.user_id=u.id where s.authority_id=p_authority_id),'[]'),
 'candidates',coalesce((select jsonb_agg(jsonb_build_object('id',c.user_id,'name',u.email) order by u.email)
  from authority_enrolment_private.staff_clearances c join auth.users u on u.id=c.user_id where c.authority_id=p_authority_id
   and c.expires_at>clock_timestamp() and c.approved_by<>auth.uid() and c.user_id<>auth.uid()
   and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<=now())
   and exists(select from auth.mfa_factors f where f.user_id=u.id and f.status='verified')
   and not exists(select from authority_enrolment_private.staff s where s.authority_id=p_authority_id and s.user_id=u.id and (s.active or s.is_registrar))),'[]'),
 'policies',coalesce((select jsonb_agg(jsonb_build_object('id',id,'jurisdiction',jurisdiction,'focus',focus,'prompt',prompt) order by created_at desc)
  from authority_enrolment_private.requirements where authority_id=p_authority_id),'[]'),
 'history',coalesce((select jsonb_agg(to_jsonb(a) order by a.seq desc) from
 (select h.seq,h.operation,h.occurred_at,u.email as actor,v.email as subject from authority_enrolment_private.admin_history h
 left join auth.users u on u.id=h.actor left join auth.users v on v.id=h.subject and h.operation not in ('team','publish')
 where h.authority_id=p_authority_id order by h.seq desc limit 25) a),'[]'));
end $$;
revoke all on function public.authority_admin_offices(),public.authority_review_planning(uuid,text,jsonb),
 public.authority_administration(uuid,text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.authority_admin_offices(),public.authority_review_planning(uuid,text,jsonb),
 public.authority_administration(uuid,text,jsonb) to authenticated;

