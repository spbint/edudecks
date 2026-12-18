-- All entries are immutable. Private notes have no shared sequence or public references.
create table authority_enrolment_private.correspondence (
 id uuid primary key default gen_random_uuid(),
 enrolment_id uuid not null references authority_enrolment_private.enrolments(id),
 actor uuid not null, capacity text not null check(capacity in ('officer','guardian')),
 assignment integer not null, occurred timestamptz not null default clock_timestamp(),
 operation text not null check(operation in ('send','note','ack')),
 target uuid references authority_enrolment_private.correspondence(id),
 body text, due date, kind text check(kind in ('png','pdf')), content bytea,
 nonce uuid not null, unique(enrolment_id,actor,nonce)
);
create index correspondence_thread on authority_enrolment_private.correspondence(enrolment_id,occurred desc);
create index correspondence_reference on authority_enrolment_private.correspondence(target);
create unique index correspondence_ack on authority_enrolment_private.correspondence(target) where operation='ack';
alter table authority_enrolment_private.correspondence enable row level security;
revoke all on authority_enrolment_private.correspondence from public,anon,authenticated,service_role;
create trigger preserve_correspondence before update or delete or truncate on authority_enrolment_private.correspondence
 for each statement execute function authority_enrolment_private.reject_evidence_change();

create function public.authority_correspondence(p_authority_id uuid,p_id uuid default null,
 p_command text default 'list',p_data jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 m jsonb; links jsonb; result jsonb; role_name text;
 e authority_enrolment_private.enrolments; old authority_enrolment_private.correspondence;
 ref uuid; request_id uuid; msg text; deadline date; fmt text; bytes bytea;
 today date:=(now() at time zone 'UTC')::date;
begin
 if p_command is null or p_command not in ('list','read','send','note','ack','file')
   or (p_command='list')<>(p_id is null) or jsonb_typeof(p_data) is distinct from 'object'
   or octet_length(p_data::text)>910000 then raise invalid_parameter_value;end if;
 m:=public.authority_my_workspaces();
 if (m->>'staff_mfa_required')::boolean is distinct from false then raise insufficient_privilege;end if;
 if p_authority_id is null then
   role_name:='guardian';links:=m->'guardian_enrolments';
 else
   perform authority_enrolment_private.require_admin(p_authority_id);
   role_name:='officer';links:=m->'managed_enrolments';
 end if;
 if p_command='list' then
   select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'name',c.learner_label,'authority',c.authority_name,
    'latest',r.latest,'unacknowledged',r.unacknowledged,'nextDue',r.next_due,'waiting',r.waiting)
    order by r.latest desc nulls last,c.learner_label,c.id),'[]') into result
   from jsonb_to_recordset(links) c(id uuid,authority_id uuid,authority_name text,learner_label text,status text,can_review boolean)
   cross join lateral (
     select max(x.occurred) latest,
       count(*) filter(where x.capacity<>role_name and not exists(
         select from authority_enrolment_private.correspondence a where a.target=x.id and a.operation='ack')) unacknowledged,
       min(x.due) filter(where not exists(
         select from authority_enrolment_private.correspondence a where a.target=x.id and a.operation='send')) next_due,
       count(*) filter(where x.capacity=role_name and x.due is not null and not exists(
         select from authority_enrolment_private.correspondence a where a.target=x.id and a.operation='send')) waiting
     from authority_enrolment_private.correspondence x where x.enrolment_id=c.id and x.operation='send'
   ) r where c.status='active' and (role_name='guardian' or (c.authority_id=p_authority_id and c.can_review));
   return jsonb_build_object('items',result,'today',today);
 end if;
 if not exists(select from jsonb_array_elements(links) l where l->>'id'=p_id::text and l->>'status'='active'
   and (role_name='guardian' or (l->>'authority_id'=p_authority_id::text and l->>'can_review'='true')))
   then raise insufficient_privilege;end if;
 if role_name='officer' then
   e:=authority_enrolment_private.lock_case(p_id,false);
   if e.authority_id is distinct from p_authority_id then raise insufficient_privilege;end if;
 else
   select * into e from authority_enrolment_private.enrolments where id=p_id for update;
 end if;
 if e.closed_at is not null or e.claimed_at is null or authority_enrolment_private.live_reviewer(p_id) is distinct from role_name
   then raise insufficient_privilege;end if;
 if p_command='file' then
   select jsonb_build_object('kind',x.kind,'content',encode(x.content,'base64'),'digest',encode(sha256(x.content),'hex'))
     into result from authority_enrolment_private.correspondence x where x.id=(p_data->>'target')::uuid
      and x.enrolment_id=p_id and x.operation='send' and x.content is not null;
   if result is null then raise insufficient_privilege;end if;
   return result;
 end if;
 if p_command in ('send','note','ack') then
   if p_command='note' and role_name<>'officer' then raise insufficient_privilege;end if;
   if p_data->>'assignment' is distinct from e.assignment_revision::text then raise exception using errcode='PT409';end if;
   request_id:=(p_data->>'nonce')::uuid;
   ref:=(p_data->>'target')::uuid;
   if request_id is null or (p_command='ack' and ref is null) or (p_command='note' and ref is not null)
      or (p_command<>'send' and (p_data ? 'file' or p_data ? 'due')) then raise invalid_parameter_value;end if;
   if ref is not null and not exists(select from authority_enrolment_private.correspondence x
       where x.id=ref and x.enrolment_id=p_id and x.operation='send' and x.capacity<>role_name)
     then raise insufficient_privilege;end if;
   if p_command<>'ack' then
     msg:=btrim(p_data->>'body');
     if jsonb_typeof(p_data->'body') is distinct from 'string' or msg!~'[^[:space:]]' or length(msg)>4000
      then raise invalid_parameter_value;end if;
   end if;
   if p_data ? 'due' then
     if role_name<>'officer' or coalesce(p_data->>'due','')!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then raise invalid_parameter_value;end if;
     deadline:=(p_data->>'due')::date;
     if deadline<today or deadline>today+365 then raise invalid_parameter_value;end if;
   end if;
   if p_data ? 'file' then
     fmt:=p_data#>>'{file,kind}';
     if fmt='png' then bytes:=authority_enrolment_private.submission_png(p_data#>>'{file,content}');
     elsif fmt='pdf' then
       bytes:=decode(p_data#>>'{file,content}','base64');
       if octet_length(bytes)<64 or substring(bytes from 1 for 5)<>convert_to('%PDF-','UTF8')
         or position(convert_to('%%EOF','UTF8') in substring(bytes from greatest(1,octet_length(bytes)-64)))=0
         then raise invalid_parameter_value;end if;
     else raise invalid_parameter_value;end if;
     if bytes is null or octet_length(bytes)>655360 then raise invalid_parameter_value;end if;
   end if;
   select * into old from authority_enrolment_private.correspondence where enrolment_id=p_id and actor=auth.uid() and nonce=request_id;
   if found then
     if row(old.operation,old.target,old.body,old.due,old.kind,old.content) is distinct from
        row(p_command,ref,msg,deadline,fmt,bytes) then raise exception using errcode='PT409';end if;
   else
     insert into authority_enrolment_private.correspondence(enrolment_id,actor,capacity,assignment,operation,target,body,due,kind,content,nonce)
       values(p_id,auth.uid(),role_name,e.assignment_revision,p_command,ref,msg,deadline,fmt,bytes,request_id)
       on conflict (target) where operation='ack' do nothing;
   end if;
 end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'capacity',x.capacity,'occurred',x.occurred,
    'operation',x.operation,'target',x.target,'body',x.body,'due',x.due,'kind',x.kind,
    'digest',encode(sha256(x.content),'hex'))||
    case when role_name='officer' then jsonb_build_object('actor',x.actor,'assignment',x.assignment) else '{}' end
    order by x.occurred desc,x.id),'[]') into result
 from authority_enrolment_private.correspondence x where x.enrolment_id=p_id and (role_name='officer' or x.operation<>'note');
 return jsonb_build_object('history',result,'assignment',e.assignment_revision,'today',today,'role',role_name);
end $$;
revoke all on function public.authority_correspondence(uuid,uuid,text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.authority_correspondence(uuid,uuid,text,jsonb) to authenticated;
