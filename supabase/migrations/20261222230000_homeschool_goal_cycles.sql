-- Private short cycles. No automatic assessment, publication or authority access.
create table public.homeschool_goal_cycles (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 family_id uuid not null,
 learner_id uuid not null,
 foreign key (family_id,learner_id) references public.learners(family_id,id) on delete cascade,
 goal text not null check(length(btrim(goal)) between 1 and 500),
 title text not null check(length(btrim(title)) between 1 and 500),
 measure text not null check(length(btrim(measure)) between 1 and 300),
 strategy text not null check(length(btrim(strategy)) between 1 and 600),
 started date not null,
 due date not null check(due>started and due<=started+365),
 total integer not null check(total between 1 and 1000),
 baseline integer not null check(baseline>=0),
 target integer not null check(target>baseline and target<=total),
 checks jsonb not null default '[]'::jsonb,
 outcome text check(outcome in ('Complete','Adapt','Pause')),
 reflection text,
 revision integer not null default 0,
 created_at timestamptz not null default now()
);
create unique index homeschool_one_active_cycle on public.homeschool_goal_cycles(owner_id,family_id,learner_id,goal) where outcome is null;
create index homeschool_cycle_scope on public.homeschool_goal_cycles(family_id,learner_id,owner_id,created_at);
alter table public.homeschool_goal_cycles enable row level security;
revoke all on public.homeschool_goal_cycles from public,anon,authenticated;
grant select,insert on public.homeschool_goal_cycles to authenticated;
grant update(checks,outcome,reflection,revision) on public.homeschool_goal_cycles to authenticated;
create policy cycle_owner on public.homeschool_goal_cycles for all to authenticated
 using (owner_id=(select auth.uid()) and public.is_family_member(family_id))
 with check (owner_id=(select auth.uid()) and public.is_family_member(family_id));

create function public.check_homeschool_cycle_write() returns trigger
language plpgsql set search_path='' as $$
declare item jsonb; latest date; today_max date:=(now() at time zone 'UTC')::date+1;
begin
 if tg_op='INSERT' then
  if new.started>today_max or new.checks<>'[]'::jsonb or new.revision<>0 or new.outcome is not null or new.reflection is not null
  then raise exception 'Invalid starting cycle'; end if;
  new.created_at:=now();
  return new;
 end if;
 if old.outcome is not null or new.revision<>old.revision+1 then raise exception 'Cycle changed'; end if;
 if new.outcome is not null then
  if new.checks<>old.checks or coalesce(length(btrim(new.reflection)),0) not between 1 and 600
     or (new.outcome='Complete' and jsonb_array_length(old.checks)=0) then raise exception 'Review required'; end if;
  return new;
 end if;
 if new.reflection is not null or jsonb_typeof(new.checks)<>'array' or jsonb_array_length(new.checks) not between 1 and 366
   or (new.checks - (-1))<>old.checks then raise exception 'Append a single result'; end if;
 item:=new.checks->-1;
 latest:=coalesce((old.checks->-1->>'date')::date,new.started);
 if (jsonb_typeof(item)='object' and item ?& array['date','score','note']
   and item-array['date','score','note']='{}'::jsonb
   and item->>'date' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' and (item->>'date')::date>latest and (item->>'date')::date<=today_max
   and jsonb_typeof(item->'score')='number' and item->>'score' ~ '^[0-9]+$' and (item->>'score')::integer between 0 and new.total
   and jsonb_typeof(item->'note')='string' and length(item->>'note')<=300) is not true
 then raise exception 'Invalid follow-up'; end if;
 return new;
end $$;
revoke all on function public.check_homeschool_cycle_write() from public,anon,authenticated;
create trigger validate_homeschool_cycle before insert or update on public.homeschool_goal_cycles
 for each row execute function public.check_homeschool_cycle_write();
