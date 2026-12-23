-- 4.8A. Preview only. No writes to casework, rosters, tasks or delivery queues.
-- Pack dates are engine coverage dates, not representations of legal commencement.
create table authority_enrolment_private.rule_packs(
 profile text not null check(profile ~ '^[A-Z][A-Z0-9_-]{1,39}$'),
 revision integer not null check(revision>0),
 jurisdiction text not null check(length(jurisdiction) between 2 and 80),
 pathway text not null check(length(pathway) between 2 and 80),
 zone text not null,
 valid_from date not null check(isfinite(valid_from)),
 valid_until date not null check(isfinite(valid_until) and valid_until>=valid_from),
 source text not null check(length(source) between 3 and 300),
 source_url text check(source_url ~ '^https://[^[:space:]]+$'),
 rules jsonb not null,
 primary key(profile,revision),
 exclude using gist (daterange(valid_from,valid_until,'[]') with &&,
  int8range(hashtextextended(profile,0),hashtextextended(profile,0),'[]') with &&)
);
create table authority_enrolment_private.rule_snapshots(
 id uuid primary key default gen_random_uuid(),
 authority_id uuid not null references authority_enrolment_private.organisations(id),
 actor uuid not null, recorded_at timestamptz not null default clock_timestamp(),
 profile text not null, revision integer not null, evaluated_on date not null,
 engine integer not null default 1, inputs jsonb not null, result jsonb not null,
 foreign key(profile,revision) references authority_enrolment_private.rule_packs
);
create index rule_snapshot_history on authority_enrolment_private.rule_snapshots(authority_id,recorded_at desc,id);
alter table authority_enrolment_private.rule_packs enable row level security;
alter table authority_enrolment_private.rule_snapshots enable row level security;
revoke all on authority_enrolment_private.rule_packs,authority_enrolment_private.rule_snapshots from public,anon,authenticated,service_role;
create trigger preserve_packs before update or delete or truncate on authority_enrolment_private.rule_packs
 for each statement execute function authority_enrolment_private.reject_evidence_change();
create trigger preserve_snapshots before update or delete or truncate on authority_enrolment_private.rule_snapshots
 for each statement execute function authority_enrolment_private.reject_evidence_change();

-- The input vocabulary contains no personal identifiers or free text. Unknown
-- facts remain unknown. No expressions, SQL or executable policy strings.
create function authority_enrolment_private.valid_rule_facts(f jsonb) returns boolean
language plpgsql immutable set search_path='' as $$
declare k text; v jsonb;
begin
 if jsonb_typeof(f) is distinct from 'object' then return false;end if;
 for k,v in select * from jsonb_each(f) loop
  if k in ('grade','age') then
   if jsonb_typeof(v)<>'number' or v::text !~ '^[0-9]{1,2}$' or v::int>(case when k='grade' then 13 else 25 end) then return false;end if;
  elsif k in ('continuing','selected','previous_school','district_service','approved_exemption') then
   if jsonb_typeof(v)<>'boolean' then return false;end if;
  else return false;end if;
 end loop;
 return true;
end $$;

create function authority_enrolment_private.validate_pack() returns trigger
language plpgsql set search_path='' as $$
declare r jsonb; seen text[]:='{}'; w jsonb;
begin
 if not exists(select from pg_catalog.pg_timezone_names where name=new.zone)
 or jsonb_typeof(new.rules)<>'array' or jsonb_array_length(new.rules) not between 1 and 128
 or octet_length(new.rules::text)>120000 then raise invalid_parameter_value;end if;
 for r in select * from jsonb_array_elements(new.rules) loop
  if jsonb_typeof(r)<>'object' or not (r ?& array['id','label','mode','owner','basis','module'])
   or r-array['id','label','mode','owner','basis','module','when','window','choices','handling']<>'{}'::jsonb
   or exists(select from jsonb_each(r) x where x.key not in ('when','window','choices')
      and (jsonb_typeof(x.value)<>'string' or length(btrim(x.value#>>'{}')) not between 1 and 256))
   or r->>'id' !~ '^[a-z][a-z0-9_]{0,47}$' or (r->>'id')=any(seen)
   or r->>'module' not in ('registration','guardian','eligibility','program','curriculum','adjustments',
   'attendance','hours','portfolio','progress','testing','reporting','visits','evaluation','suitability',
   'safeguarding','conditions','interventions','renewal','exemptions','appeals','correspondence','records','assurance')
   or r->>'mode' not in ('safeguard','required','local','optional','prohibited')
   or r->>'owner' not in ('platform','family','authority','officer','registrar','evaluator','council')
   or (r->>'mode'='safeguard' and (r->>'owner'<>'platform' or r ? 'when'))
   or (r->>'mode'='local' and r->>'owner' not in ('authority','officer','registrar'))
   or (r->>'mode'='optional' and r->>'owner'<>'family')
   or coalesce(r->>'handling','none') not in ('none','private','inspect','submit','attest')
   or (r->>'mode'='prohibited' and r ?| array['window','choices','handling'])
   or not authority_enrolment_private.valid_rule_facts(coalesce(r->'when','{}'))
  then raise invalid_parameter_value;end if;
  seen:=array_append(seen,r->>'id');
  if r ? 'choices' then
   if jsonb_typeof(r->'choices')<>'array' or jsonb_array_length(r->'choices') not between 2 and 12
    or exists(select from jsonb_array_elements(r->'choices') x where jsonb_typeof(x)<>'string'
     or length(btrim(x#>>'{}')) not between 1 and 100)
    or (select count(distinct value) from jsonb_array_elements(r->'choices'))<>jsonb_array_length(r->'choices')
   then raise invalid_parameter_value;end if;
  end if;
  if r ? 'window' then
   w:=r->'window';
   if jsonb_typeof(w)<>'object' or not (w ?& array['anchor','start','end'])
    or w-array['anchor','start','end']<>'{}'::jsonb
    or coalesce(w->>'anchor','') not in ('expiry','registration','request','term_end')
    or exists(select from jsonb_each(w) x where x.key<>'anchor' and
      (jsonb_typeof(x.value)<>'number' or x.value::text !~ '^-?[0-9]{1,4}$'))
    or (w->>'start')::int>(w->>'end')::int then raise invalid_parameter_value;end if;
  end if;
 end loop;
 return new;
end $$;
create trigger validate_rules before insert on authority_enrolment_private.rule_packs
 for each row execute function authority_enrolment_private.validate_pack();

create function authority_enrolment_private.evaluate_pack(p_profile text,p_revision integer,p_day date,p_inputs jsonb)
returns jsonb language plpgsql stable set search_path='' as $$
declare p authority_enrolment_private.rule_packs; facts jsonb:=coalesce(p_inputs->'facts','{}');
 anchors jsonb:=coalesce(p_inputs->'dates','{}'); switches jsonb:=coalesce(p_inputs->'local','{}');
 r jsonb; w jsonb; k text; v jsonb; status text; reason text; missing jsonb;
 base date; opens date; due date; items jsonb:='[]'; needs_review boolean:=false;
begin
 select * into p from authority_enrolment_private.rule_packs where profile=p_profile and revision=p_revision;
 if not found or p_day is null or not isfinite(p_day) or p_day<p.valid_from or p_day>p.valid_until
 then raise exception using errcode='PT409',message='No matching profile version for this date.';end if;
 if jsonb_typeof(p_inputs) is distinct from 'object' or octet_length(p_inputs::text)>8192
 or p_inputs-array['facts','dates','local']<>'{}'::jsonb
 or not authority_enrolment_private.valid_rule_facts(facts) or jsonb_typeof(anchors)<>'object'
 or jsonb_typeof(switches)<>'object' then raise invalid_parameter_value;end if;
 for k,v in select * from jsonb_each(facts) loop
  if not exists(select from jsonb_array_elements(p.rules) x where (x->'when') ? k) then raise invalid_parameter_value;end if;
 end loop;
 for k,v in select * from jsonb_each(anchors) loop
  if not exists(select from jsonb_array_elements(p.rules) x where x#>>'{window,anchor}'=k)
   or (v#>>'{}') is null or (v#>>'{}') !~ '^[1-9][0-9]{3}-[0-9]{2}-[0-9]{2}$'
   or (v#>>'{}')::date not between date '1100-01-01' and date '9900-12-31' then raise invalid_parameter_value;end if;
 end loop;
 for k,v in select * from jsonb_each(switches) loop
  if jsonb_typeof(v)<>'boolean' or not exists(select from jsonb_array_elements(p.rules) x
    where x->>'id'=k and x->>'mode'='local') then raise insufficient_privilege;end if;
 end loop;
 for r in select * from jsonb_array_elements(p.rules) loop
  w:=r->'window'; opens:=null;due:=null;
  select coalesce(jsonb_agg(key order by key),'[]') into missing from jsonb_each(r->'when') where not facts ? key;
  if exists(select from jsonb_each(r->'when') where facts ? key and facts->key<>value) then
   status:='outside';reason:='The known facts exclude this rule.';missing:='[]';
  elsif missing<>'[]'::jsonb then status:='review';reason:='Confirm missing facts before applying this rule.';
  elsif r->>'mode'='prohibited' then status:='blocked';reason:='This request is prohibited.';
  elsif r->>'mode'='local' and not coalesce((switches->>(r->>'id'))::boolean,false) then
    status:='disabled';reason:='Local option left off.';
  elsif w is not null and not anchors ? (w->>'anchor') then
    status:='review';reason:='A date is missing.';missing:=jsonb_build_array(w->>'anchor');
  else
   status:=r->>'mode';reason:=case status when 'optional' then 'Family choice. No penalty for declining.'
    when 'local' then 'Internal authority process only.' when 'safeguard' then 'Protected platform control.'
    else 'Applies to this scenario.' end;
   if w is not null then
    base:=(anchors->>(w->>'anchor'))::date;opens:=base+(w->>'start')::int;due:=base+(w->>'end')::int;
    if p_day<opens then status:='upcoming';reason:='The window has not opened.';
    elsif p_day>due then status:='review';reason:='Window passed. Refer for human review without automatic refusal.';
    else status:='in_window';reason:='Within the inclusive date window.';end if;
   end if;
  end if;
  if status='review' then needs_review:=true;end if;
  items:=items||jsonb_build_array(r||jsonb_build_object('status',status,'reason',reason,'missing',missing,'opens',opens,'due',due));
 end loop;
 return jsonb_build_object('engine',1,'preview',true,'profile',p.profile,'revision',p.revision,'zone',p.zone,
  'source',p.source,'url',p.source_url,'day',p_day,'review',needs_review,'items',items);
end $$;

-- Reference examples only. No activation, case mappings or legal certification.
insert into authority_enrolment_private.rule_packs
(profile,revision,jurisdiction,pathway,zone,valid_from,valid_until,source,source_url,rules)
values
('AU-TAS',1,'Tasmania','Continuing program example','Australia/Hobart','2026-12-20','2028-12-31',
'Education Act 2016 (Tas), s 67(2)–(3) · ordinary renewal window only',
'https://www.legislation.tas.gov.au/view/whole/html/current/act-2016-051',
'[
 {"id":"access","module":"records","label":"Limit access to authorised records","mode":"safeguard","owner":"platform","basis":"MyLearna platform policy"},
 {"id":"renewal","module":"renewal","label":"Ordinary renewal application window","mode":"required","owner":"family","basis":"Section 67(2) for continuing programs. Under section 67(3) the Registrar may accept a late application.","when":{"continuing":true},"window":{"anchor":"expiry","start":-105,"end":-84},"handling":"submit"}
]'),
('EXAMPLE',1,'Fictional authority','Training example','UTC','2026-01-01','2028-12-31',
'Illustration only · no legislative effect',null,
'[
 {"id":"access","module":"records","label":"Keep private work separate","mode":"safeguard","owner":"platform","basis":"Platform safeguard"},
 {"id":"return","module":"reporting","label":"Selected progress review","mode":"required","owner":"family","basis":"Example review rule","when":{"selected":true,"approved_exemption":false},"choices":["Progress summary","Evaluator statement"],"handling":"submit","window":{"anchor":"request","start":0,"end":30}},
 {"id":"meeting","module":"visits","label":"Arrange an internal review meeting","mode":"local","owner":"officer","basis":"Example staff preference"},
 {"id":"journal","module":"portfolio","label":"Maintain a private learning journal","mode":"optional","owner":"family","basis":"Family service","handling":"private"},
 {"id":"bulk","module":"portfolio","label":"Require the entire private journal","mode":"prohibited","owner":"authority","basis":"Example disclosure restriction"}
]');

create function public.authority_rule_preview(p_authority_id uuid,p_command text default 'catalogue',
 p_profile text default null,p_revision integer default null,p_day date default null,p_inputs jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare output jsonb; saved uuid; stamp timestamptz;
begin
 perform authority_enrolment_private.require_admin(p_authority_id);
 if not exists(select from authority_enrolment_private.staff where active and is_registrar
   and authority_id=p_authority_id and user_id=auth.uid()) then raise insufficient_privilege;end if;
 if p_command='catalogue' then
  return jsonb_build_object('profiles',(select jsonb_agg(to_jsonb(p)||jsonb_build_object('today',(now() at time zone p.zone)::date)
   order by profile,revision desc) from authority_enrolment_private.rule_packs p),
   'history',(select coalesce(jsonb_agg(to_jsonb(h) order by recorded_at desc),'[]') from (
     select id,recorded_at,inputs,result from authority_enrolment_private.rule_snapshots
     where authority_id=p_authority_id order by recorded_at desc,id limit 10) h));
 end if;
 if p_command is null or p_command not in ('preview','save') then raise invalid_parameter_value;end if;
 output:=authority_enrolment_private.evaluate_pack(p_profile,p_revision,p_day,p_inputs);
 if p_command='save' then
  insert into authority_enrolment_private.rule_snapshots(authority_id,actor,profile,revision,evaluated_on,inputs,result)
   values(p_authority_id,auth.uid(),p_profile,p_revision,p_day,p_inputs,output) returning id,recorded_at into saved,stamp;
 end if;
 return jsonb_build_object('result',output,'saved',saved,'recorded_at',stamp);
end $$;
revoke all on function authority_enrolment_private.valid_rule_facts(jsonb),
 authority_enrolment_private.validate_pack(),
 authority_enrolment_private.evaluate_pack(text,integer,date,jsonb),
 public.authority_rule_preview(uuid,text,text,integer,date,jsonb)
 from public,anon,authenticated,service_role;
grant execute on function public.authority_rule_preview(uuid,text,text,integer,date,jsonb) to authenticated;
