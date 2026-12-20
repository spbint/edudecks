-- 4.8B. Research references only. An authority selection is a preview default.
-- It never binds a learner, issues a notice, or confers statutory powers.
create table authority_enrolment_private.countries(
 code text primary key check(code ~ '^[A-Z]{2}$'), name text unique not null
);
create table authority_enrolment_private.jurisdictions(
 code text primary key, country text not null references authority_enrolment_private.countries,
 name text not null, kind text not null check(kind in ('state','territory','nation')),
 unique(country,name), check(code ~ '^[A-Z]{2}-[A-Z]{2,3}$' and left(code,2)=country)
);
-- Actual legal dates stay null until verified. Never substitute a research
-- date, software coverage date or consultation deadline for commencement.
create table authority_enrolment_private.legal_sources(
 jurisdiction text not null references authority_enrolment_private.jurisdictions,
 source_id text not null, version integer not null check(version>0),
 previous_version integer, title text not null, kind text not null
 check(kind in ('legislation','guidance','consultation','local','form')),
 scope_note text not null, status text not null check(status in ('reference','watch','retired')),
 url text not null check(url ~ '^https://[^[:space:]]+$'),
 researched_on date not null, review_due date not null check(review_due>researched_on),
 effective_from date, effective_to date, amendment text,
 primary key(jurisdiction,source_id,version),
 foreign key(jurisdiction,source_id,previous_version) references authority_enrolment_private.legal_sources,
 check((version=1 and previous_version is null) or (version>1 and previous_version is not null
    and previous_version=version-1 and nullif(btrim(amendment),'') is not null)),
 check(effective_to is null or (effective_from is not null and effective_to>=effective_from)),
 check(kind<>'consultation' or status<>'reference')
);
-- A framework binds one immutable engine revision to exact source versions.
create table authority_enrolment_private.framework_sources(
 jurisdiction text not null references authority_enrolment_private.jurisdictions,
 revision integer not null, source_id text not null, version integer not null,
 primary key(jurisdiction,revision,source_id),
 foreign key(jurisdiction,revision) references authority_enrolment_private.rule_packs(profile,revision),
 foreign key(jurisdiction,source_id,version) references authority_enrolment_private.legal_sources
);
create table authority_enrolment_private.legislative_events(
 authority_id uuid not null references authority_enrolment_private.organisations,
 seq integer not null check(seq>0), actor uuid not null,
 recorded_at timestamptz not null default clock_timestamp(),
 operation text not null check(operation in ('map','clear','flag','checked')),
 jurisdiction text references authority_enrolment_private.jurisdictions,
 source_id text, version integer,
 primary key(authority_id,seq),
 foreign key(jurisdiction,source_id,version) references authority_enrolment_private.legal_sources,
 check((operation='clear')=(jurisdiction is null)),
 check((operation in ('flag','checked'))=(source_id is not null) and (source_id is null)=(version is null))
);
create index source_review_history on authority_enrolment_private.legislative_events
 (authority_id,jurisdiction,source_id,version,seq desc);
do $install$
declare t text;
begin
 foreach t in array array['countries','jurisdictions','legal_sources','framework_sources','legislative_events'] loop
  execute format('alter table authority_enrolment_private.%I enable row level security',t);
  execute format('revoke all on authority_enrolment_private.%I from public,anon,authenticated,service_role',t);
  execute format('create trigger preserve_versions before update or delete or truncate on authority_enrolment_private.%I
   for each statement execute function authority_enrolment_private.reject_evidence_change()',t);
 end loop;
end $install$;

insert into authority_enrolment_private.countries values
 ('AU','Australia'),('GB','United Kingdom'),('US','United States');
insert into authority_enrolment_private.jurisdictions values
 ('AU-TAS','AU','Tasmania','state'),
 ('AU-VIC','AU','Victoria','state'),
 ('AU-NSW','AU','New South Wales','state'),
 ('AU-QLD','AU','Queensland','state'),
 ('AU-SA','AU','South Australia','state'),
 ('AU-WA','AU','Western Australia','state'),
 ('AU-ACT','AU','Australian Capital Territory','territory'),
 ('AU-NT','AU','Northern Territory','territory'),
 ('GB-ENG','GB','England','nation'),
 ('GB-WLS','GB','Wales','nation'),
 ('GB-SCT','GB','Scotland','nation'),
 ('GB-NIR','GB','Northern Ireland','nation'),
 ('US-AL','US','Alabama','state'),
 ('US-AK','US','Alaska','state'),
 ('US-AZ','US','Arizona','state'),
 ('US-AR','US','Arkansas','state'),
 ('US-CA','US','California','state'),
 ('US-CO','US','Colorado','state'),
 ('US-CT','US','Connecticut','state'),
 ('US-DE','US','Delaware','state'),
 ('US-FL','US','Florida','state'),
 ('US-GA','US','Georgia','state'),
 ('US-HI','US','Hawaii','state'),
 ('US-ID','US','Idaho','state'),
 ('US-IL','US','Illinois','state'),
 ('US-IN','US','Indiana','state'),
 ('US-IA','US','Iowa','state'),
 ('US-KS','US','Kansas','state'),
 ('US-KY','US','Kentucky','state'),
 ('US-LA','US','Louisiana','state'),
 ('US-ME','US','Maine','state'),
 ('US-MD','US','Maryland','state'),
 ('US-MA','US','Massachusetts','state'),
 ('US-MI','US','Michigan','state'),
 ('US-MN','US','Minnesota','state'),
 ('US-MS','US','Mississippi','state'),
 ('US-MO','US','Missouri','state'),
 ('US-MT','US','Montana','state'),
 ('US-NE','US','Nebraska','state'),
 ('US-NV','US','Nevada','state'),
 ('US-NH','US','New Hampshire','state'),
 ('US-NJ','US','New Jersey','state'),
 ('US-NM','US','New Mexico','state'),
 ('US-NY','US','New York','state'),
 ('US-NC','US','North Carolina','state'),
 ('US-ND','US','North Dakota','state'),
 ('US-OH','US','Ohio','state'),
 ('US-OK','US','Oklahoma','state'),
 ('US-OR','US','Oregon','state'),
 ('US-PA','US','Pennsylvania','state'),
 ('US-RI','US','Rhode Island','state'),
 ('US-SC','US','South Carolina','state'),
 ('US-SD','US','South Dakota','state'),
 ('US-TN','US','Tennessee','state'),
 ('US-TX','US','Texas','state'),
 ('US-UT','US','Utah','state'),
 ('US-VT','US','Vermont','state'),
 ('US-VA','US','Virginia','state'),
 ('US-WA','US','Washington','state'),
 ('US-WV','US','West Virginia','state'),
 ('US-WI','US','Wisconsin','state'),
 ('US-WY','US','Wyoming','state');

insert into authority_enrolment_private.legal_sources(jurisdiction,source_id,version,title,kind,scope_note,status,url,researched_on,review_due) values
 ('AU-TAS','AU-TAS-1','1','Education Act 2016 · s 67(2)–(3)','legislation','Continuing program applications and late acceptance','reference','https://www.legislation.tas.gov.au/view/whole/html/current/act-2016-051','2026-12-20','2027-03-20'),
 ('AU-VIC','AU-VIC-2','1','VRQA · Home education reviews','guidance','Review selection and learning areas','reference','https://www2.vrqa.vic.gov.au/understand-home-education-reviews','2026-12-20','2027-03-20'),
 ('AU-VIC','AU-VIC-3','1','VRQA · Learning plans','guidance','Learning area exemption process','reference','https://www2.vrqa.vic.gov.au/develop-home-education-learning-plan','2026-12-20','2027-03-20'),
 ('AU-QLD','AU-QLD-4','1','Queensland · Home education','guidance','Annual progress report and continuing program','reference','https://www.qld.gov.au/education/schools/information/programs/homeed','2026-12-20','2027-03-20'),
 ('AU-QLD','AU-QLD-5','1','Queensland · Reporting requirements','guidance','Invitation in month nine and report in month ten','reference','https://education.qld.gov.au/schools-educators/other-education/home-education/reports','2026-12-20','2027-03-20'),
 ('GB-ENG','GB-ENG-6','1','GOV.UK · Educating your child at home','guidance','Full-time education, curriculum and school withdrawal','reference','https://www.gov.uk/home-education','2026-12-20','2027-03-20'),
 ('GB-ENG','GB-ENG-7','1','Children’s Wellbeing and Schools Act 2026 · s 38','legislation','Check territorial commencement and transition before use','watch','https://www.legislation.gov.uk/ukpga/2026/21/section/38/2026-08-17?view=plain+extent','2026-12-20','2027-03-20'),
 ('GB-ENG','GB-ENG-8','1','DfE · Children Not in School consultation','consultation','Draft guidance only. Check the final instrument and commencement.','watch','https://consult.education.gov.uk/non-school-education-division/children-not-in-school/supporting_documents/children-not-in-school-statutory-guidance-consultation-document__pdf#page=1','2026-12-20','2027-03-20'),
 ('US-NY','US-NY-9','1','NYSED · Home instruction','guidance','District notice and individualised instruction plan','reference','https://www.nysed.gov/nonpublic-schools/home-instruction','2026-12-20','2027-03-20'),
 ('US-NY','US-NY-10','1','NYC Public Schools · Home schooling','local','Reporting cycle example only. Local filing methods are outside this profile.','reference','https://www.schools.nyc.gov/enrollment/enrollment-help/home-schooling','2026-12-20','2027-03-20'),
 ('US-NY','US-NY-11','1','NYC · Quarterly report form','form','Grade bands and instructional hours under 100.10(f)(2)','reference','https://www.schools.nyc.gov/docs/default-source/default-document-library/home-schooling-quarterly-report.pdf#page=1','2026-12-20','2027-03-20'),
 ('US-TX','US-TX-12','1','Texas Education Agency · Home schooling','guidance','Agency scope and family-directed instruction','reference','https://tea2.tea.texas.gov/families-and-students/finding-school-your-child/home-schooling','2026-12-20','2027-03-20');

create or replace function authority_enrolment_private.valid_rule_facts(f jsonb) returns boolean
language plpgsql immutable set search_path='' as $$
declare k text; v jsonb;
begin
 if jsonb_typeof(f) is distinct from 'object' then return false;end if;
 for k,v in select * from jsonb_each(f) loop
  if k in ('grade','age') then
   if jsonb_typeof(v)<>'number' or v::text !~ '^[0-9]{1,2}$' or v::int>(case when k='grade' then 13 else 25 end) then return false;end if;
  elsif k in ('continuing','selected','special_school','previous_school','district_service','approved_exemption') then
   if jsonb_typeof(v)<>'boolean' then return false;end if;
  else return false;end if;
 end loop;
 return true;
end $$;

insert into authority_enrolment_private.rule_packs values
 ('AU-VIC','1','Victoria','Review selection and one learning area','Australia/Melbourne','2026-12-20','2028-12-31','VRQA · Home education reviews','https://www2.vrqa.vic.gov.au/understand-home-education-reviews','[
 {
  "id": "access",
  "module": "records",
  "label": "Restrict access to authorised records",
  "owner": "platform",
  "basis": "MyLearna platform policy",
  "mode": "safeguard"
 },
 {
  "id": "review",
  "module": "evaluation",
  "label": "Review a selected program",
  "owner": "authority",
  "basis": "VRQA samples up to 10% of registrations annually. Selection is supplied by the authority.",
  "mode": "required",
  "when": {
   "selected": true
  }
 },
 {
  "id": "area",
  "module": "curriculum",
  "label": "Demonstrate coverage for the learning area being reviewed",
  "owner": "family",
  "basis": "Consider the eight learning areas and any approved area-specific exemption. Repeat per area.",
  "mode": "required",
  "when": {
   "selected": true,
   "approved_exemption": false
  },
  "handling": "inspect"
 },
 {
  "id": "review_meeting",
  "module": "evaluation",
  "label": "Coordinate an internal review meeting",
  "owner": "officer",
  "basis": "Illustrative internal task only",
  "mode": "local",
  "when": {
   "selected": true
  }
 }
]');

insert into authority_enrolment_private.rule_packs values
 ('AU-QLD','1','Queensland','Annual reporting for registered learners','Australia/Brisbane','2026-12-20','2028-12-31','Queensland · Home education','https://www.qld.gov.au/education/schools/information/programs/homeed','[
 {
  "id": "access",
  "module": "records",
  "label": "Restrict access to authorised records",
  "owner": "platform",
  "basis": "MyLearna platform policy",
  "mode": "safeguard"
 },
 {
  "id": "progress",
  "module": "progress",
  "label": "Annual educational progress report",
  "owner": "family",
  "basis": "The invitation is issued in month nine and the report is due in month ten. Confirm the exact due date on the official invitation.",
  "mode": "required",
  "handling": "submit"
 },
 {
  "id": "next_program",
  "module": "program",
  "label": "Include the updated program for the coming year",
  "owner": "family",
  "basis": "Continuing registrations only.",
  "mode": "required",
  "when": {
   "continuing": true
  },
  "handling": "submit"
 },
 {
  "id": "template",
  "module": "reporting",
  "label": "Use the department’s sample templates",
  "owner": "family",
  "basis": "Templates are optional aids.",
  "mode": "optional"
 }
]');

insert into authority_enrolment_private.rule_packs values
 ('GB-ENG','1','England','Compulsory age home education','Europe/London','2026-12-20','2028-12-31','GOV.UK · Educating your child at home','https://www.gov.uk/home-education','[
 {
  "id": "access",
  "module": "records",
  "label": "Restrict access to authorised records",
  "owner": "platform",
  "basis": "MyLearna platform policy",
  "mode": "safeguard"
 },
 {
  "id": "suitable",
  "module": "suitability",
  "label": "Provide suitable full-time education",
  "owner": "family",
  "basis": "GOV.UK home education guidance for children of compulsory school age.",
  "mode": "required"
 },
 {
  "id": "curriculum",
  "module": "curriculum",
  "label": "Require use of the national curriculum solely because a child is home educated",
  "owner": "authority",
  "basis": "The general home education guidance permits a different curriculum.",
  "mode": "prohibited"
 },
 {
  "id": "withdrawal",
  "module": "eligibility",
  "label": "Check council permission before withdrawal from a special school",
  "owner": "family",
  "basis": "Confirm the placement and consent requirements with the council. Other special circumstances require separate review.",
  "mode": "required",
  "when": {
   "special_school": true
  }
 }
]');

insert into authority_enrolment_private.rule_packs values
 ('US-NY','1','New York','Home instruction for a full school year','America/New_York','2026-12-20','2028-12-31','NYSED · Home instruction','https://www.nysed.gov/nonpublic-schools/home-instruction','[
 {
  "id": "access",
  "module": "records",
  "label": "Restrict access to authorised records",
  "owner": "platform",
  "basis": "MyLearna platform policy",
  "mode": "safeguard"
 },
 {
  "id": "intent",
  "module": "registration",
  "label": "Notify the district superintendent in writing",
  "owner": "family",
  "basis": "NYSED home instruction guidance.",
  "mode": "required",
  "handling": "submit"
 },
 {
  "id": "plan",
  "module": "program",
  "label": "Prepare an individualised home instruction plan",
  "owner": "family",
  "basis": "Follow district procedures under Part 100.10.",
  "mode": "required",
  "handling": "submit"
 },
 {
  "id": "quarterly",
  "module": "reporting",
  "label": "Schedule four reports for the full school year",
  "owner": "family",
  "basis": "Use the individual plan dates. Mid-year starts need separate calculation. Do not assume NYC deadlines elsewhere.",
  "mode": "required",
  "handling": "submit"
 },
 {
  "id": "annual",
  "module": "evaluation",
  "label": "Arrange the annual assessment",
  "owner": "family",
  "basis": "Check permitted methods for the grade and prior assessment history.",
  "mode": "required"
 },
 {
  "id": "hours_1",
  "module": "hours",
  "label": "900 annual instructional hours for grade 1",
  "owner": "family",
  "basis": "Part 100.10(f)(2), full school year. Track privately until a report is required.",
  "mode": "required",
  "when": {
   "grade": 1
  },
  "handling": "private"
 },
 {
  "id": "hours_2",
  "module": "hours",
  "label": "900 annual instructional hours for grade 2",
  "owner": "family",
  "basis": "Part 100.10(f)(2), full school year. Track privately until a report is required.",
  "mode": "required",
  "when": {
   "grade": 2
  },
  "handling": "private"
 },
 {
  "id": "hours_3",
  "module": "hours",
  "label": "900 annual instructional hours for grade 3",
  "owner": "family",
  "basis": "Part 100.10(f)(2), full school year. Track privately until a report is required.",
  "mode": "required",
  "when": {
   "grade": 3
  },
  "handling": "private"
 },
 {
  "id": "hours_4",
  "module": "hours",
  "label": "900 annual instructional hours for grade 4",
  "owner": "family",
  "basis": "Part 100.10(f)(2), full school year. Track privately until a report is required.",
  "mode": "required",
  "when": {
   "grade": 4
  },
  "handling": "private"
 },
 {
  "id": "hours_5",
  "module": "hours",
  "label": "900 annual instructional hours for grade 5",
  "owner": "family",
  "basis": "Part 100.10(f)(2), full school year. Track privately until a report is required.",
  "mode": "required",
  "when": {
   "grade": 5
  },
  "handling": "private"
 },
 {
  "id": "hours_6",
  "module": "hours",
  "label": "900 annual instructional hours for grade 6",
  "owner": "family",
  "basis": "Part 100.10(f)(2), full school year. Track privately until a report is required.",
  "mode": "required",
  "when": {
   "grade": 6
  },
  "handling": "private"
 },
 {
  "id": "hours_7",
  "module": "hours",
  "label": "990 annual instructional hours for grade 7",
  "owner": "family",
  "basis": "Part 100.10(f)(2), full school year. Track privately until a report is required.",
  "mode": "required",
  "when": {
   "grade": 7
  },
  "handling": "private"
 },
 {
  "id": "hours_8",
  "module": "hours",
  "label": "990 annual instructional hours for grade 8",
  "owner": "family",
  "basis": "Part 100.10(f)(2), full school year. Track privately until a report is required.",
  "mode": "required",
  "when": {
   "grade": 8
  },
  "handling": "private"
 },
 {
  "id": "hours_9",
  "module": "hours",
  "label": "990 annual instructional hours for grade 9",
  "owner": "family",
  "basis": "Part 100.10(f)(2), full school year. Track privately until a report is required.",
  "mode": "required",
  "when": {
   "grade": 9
  },
  "handling": "private"
 },
 {
  "id": "hours_10",
  "module": "hours",
  "label": "990 annual instructional hours for grade 10",
  "owner": "family",
  "basis": "Part 100.10(f)(2), full school year. Track privately until a report is required.",
  "mode": "required",
  "when": {
   "grade": 10
  },
  "handling": "private"
 },
 {
  "id": "hours_11",
  "module": "hours",
  "label": "990 annual instructional hours for grade 11",
  "owner": "family",
  "basis": "Part 100.10(f)(2), full school year. Track privately until a report is required.",
  "mode": "required",
  "when": {
   "grade": 11
  },
  "handling": "private"
 },
 {
  "id": "hours_12",
  "module": "hours",
  "label": "990 annual instructional hours for grade 12",
  "owner": "family",
  "basis": "Part 100.10(f)(2), full school year. Track privately until a report is required.",
  "mode": "required",
  "when": {
   "grade": 12
  },
  "handling": "private"
 }
]');

insert into authority_enrolment_private.rule_packs values
 ('US-TX','1','Texas','Independent home education · agency scope','America/Chicago','2026-12-20','2028-12-31','Texas Education Agency · Home schooling','https://tea2.tea.texas.gov/families-and-students/finding-school-your-child/home-schooling','[
 {
  "id": "access",
  "module": "records",
  "label": "Restrict access to authorised records",
  "owner": "platform",
  "basis": "MyLearna platform policy",
  "mode": "safeguard"
 },
 {
  "id": "agency",
  "module": "registration",
  "label": "Require Texas Education Agency home-school approval or registration",
  "owner": "authority",
  "basis": "TEA does not approve or register these programs. This does not resolve local withdrawal or attendance questions.",
  "mode": "prohibited"
 },
 {
  "id": "planning",
  "module": "program",
  "label": "Use private family planning tools",
  "owner": "family",
  "basis": "MyLearna service only. No submission to TEA.",
  "mode": "optional",
  "handling": "private"
 }
]');

insert into authority_enrolment_private.framework_sources
 select jurisdiction,1,source_id,version from authority_enrolment_private.legal_sources;

-- Source checks are local acknowledgements. Acknowledgement cannot promote a
-- consultation or amended, withdrawn or unverified law into a live obligation.
create function authority_enrolment_private.source_context(org uuid,region text,rev integer,day_at date)
returns jsonb language sql stable set search_path='' as $$
 with info as (
  select s.*,e.operation,e.recorded_at,
   case when s.status<>'reference' then s.status
    when s.effective_from>day_at then 'future'
    when s.effective_to<day_at then 'expired'
    when exists(select from authority_enrolment_private.legal_sources n where n.jurisdiction=s.jurisdiction
      and n.source_id=s.source_id and n.version>s.version) then 'amended'
    when e.operation='flag' then 'flagged'
    when current_date>=s.review_due then 'due'
    when e.operation='checked' then 'checked'
    else 'unchecked' end as review_state
  from authority_enrolment_private.framework_sources f
  join authority_enrolment_private.legal_sources s using(jurisdiction,source_id,version)
  left join lateral (select operation,recorded_at from authority_enrolment_private.legislative_events
    where authority_id=org and jurisdiction=s.jurisdiction and source_id=s.source_id and version=s.version
    order by seq desc limit 1) e on true
  where f.jurisdiction=region and f.revision=rev
 )
 select coalesce(jsonb_agg(to_jsonb(info) order by source_id),'[]') from info
$$;

create function authority_enrolment_private.legislative_directory(org uuid)
returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object(
  'regions',(select jsonb_agg(jsonb_build_object('code',j.code,'name',j.name,'country',c.name,'kind',j.kind,
    'available',exists(select from authority_enrolment_private.framework_sources f where f.jurisdiction=j.code))
    order by c.name,j.name)
   from authority_enrolment_private.jurisdictions j join authority_enrolment_private.countries c on c.code=j.country),
  'seq',(select coalesce(max(seq),0) from authority_enrolment_private.legislative_events where authority_id=org),
  'mapped',(select jurisdiction from authority_enrolment_private.legislative_events
   where authority_id=org and operation in ('map','clear') order by seq desc limit 1),
  'changes',(select coalesce(jsonb_agg(to_jsonb(e) order by seq desc),'[]') from
   (select seq,operation,jurisdiction,source_id,version,recorded_at from authority_enrolment_private.legislative_events
     where authority_id=org order by seq desc limit 20) e)
 )
$$;

-- Serialize local changes against the last version displayed. There is no
-- publication switch. Unconfigured jurisdictions never inherit a nearby pack.
create function public.authority_legislative_change(p_authority_id uuid,p_expected integer,p_operation text,
 p_jurisdiction text default null,p_source_id text default null,p_version integer default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare n integer;
begin
 perform authority_enrolment_private.require_admin(p_authority_id);
 if not exists(select from authority_enrolment_private.staff where active and is_registrar
  and authority_id=p_authority_id and user_id=auth.uid()) then raise insufficient_privilege;end if;
 if p_operation is null or p_operation not in ('map','clear','checked','flag')
  or (p_operation='clear')<>(p_jurisdiction is null)
  or (p_operation in ('checked','flag'))<>(p_source_id is not null)
  or (p_source_id is null)<>(p_version is null) then raise invalid_parameter_value;end if;
 perform pg_advisory_xact_lock(hashtextextended('legislation:'||p_authority_id::text,0));
 select coalesce(max(seq),0) into n from authority_enrolment_private.legislative_events where authority_id=p_authority_id;
 if n is distinct from p_expected then raise exception using errcode='PT409',message='Refresh the source register.';end if;
 if p_operation='map' and not exists(select from authority_enrolment_private.framework_sources f
   join authority_enrolment_private.rule_packs p on p.profile=f.jurisdiction and p.revision=f.revision
   where f.jurisdiction=p_jurisdiction and (now() at time zone p.zone)::date between p.valid_from and p.valid_until)
 then raise invalid_parameter_value;end if;
 if p_source_id is not null and not exists(select from authority_enrolment_private.framework_sources f
    join authority_enrolment_private.legal_sources s using(jurisdiction,source_id,version)
    where f.jurisdiction=p_jurisdiction and f.source_id=p_source_id and f.version=p_version
     and (p_operation='flag' or (s.status='reference' and s.review_due>current_date)))
 then raise invalid_parameter_value;end if;
 insert into authority_enrolment_private.legislative_events(authority_id,seq,actor,operation,jurisdiction,source_id,version)
 values(p_authority_id,n+1,auth.uid(),p_operation,p_jurisdiction,p_source_id,p_version);
 return jsonb_build_object('seq',n+1);
end $$;

create or replace function public.authority_rule_preview(p_authority_id uuid,p_command text default 'catalogue',
 p_profile text default null,p_revision integer default null,p_day date default null,p_inputs jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare output jsonb; saved uuid; stamp timestamptz; sources jsonb; needs_check boolean;
begin
 perform authority_enrolment_private.require_admin(p_authority_id);
 if not exists(select from authority_enrolment_private.staff where active and is_registrar
   and authority_id=p_authority_id and user_id=auth.uid()) then raise insufficient_privilege;end if;
 if p_command='catalogue' then
  return jsonb_build_object('directory',authority_enrolment_private.legislative_directory(p_authority_id),
   'profiles',(select jsonb_agg(to_jsonb(p)||jsonb_build_object('today',(now() at time zone p.zone)::date,
    'sources',authority_enrolment_private.source_context(p_authority_id,p.profile,p.revision,(now() at time zone p.zone)::date))
   order by profile,revision desc) from authority_enrolment_private.rule_packs p
   where p.profile='EXAMPLE' or exists(select from authority_enrolment_private.framework_sources f
    where f.jurisdiction=p.profile and f.revision=p.revision)),
   'history',(select coalesce(jsonb_agg(to_jsonb(h) order by recorded_at desc),'[]') from (
     select id,recorded_at,inputs,result from authority_enrolment_private.rule_snapshots
     where authority_id=p_authority_id order by recorded_at desc,id limit 10) h));
 end if;
 if p_command is null or p_command not in ('preview','save') then raise invalid_parameter_value;end if;
 output:=authority_enrolment_private.evaluate_pack(p_profile,p_revision,p_day,p_inputs);
 sources:=authority_enrolment_private.source_context(p_authority_id,p_profile,p_revision,p_day);
 if p_profile<>'EXAMPLE' and not exists(select from jsonb_array_elements(sources) s where s->>'status'='reference')
 then raise exception using errcode='PT409',message='No reference sources.';end if;
 needs_check:=exists(select from jsonb_array_elements(sources) s where s->>'review_state'<>'checked' or s->>'operation'='flag');
 output:=output||jsonb_build_object('sources',sources,'enforceable',false,'source_review',needs_check,
   'review',needs_check or (output->>'review')::boolean);
 if p_command='save' then
  insert into authority_enrolment_private.rule_snapshots(authority_id,actor,profile,revision,evaluated_on,inputs,result)
   values(p_authority_id,auth.uid(),p_profile,p_revision,p_day,p_inputs,output) returning id,recorded_at into saved,stamp;
 end if;
 return jsonb_build_object('result',output,'saved',saved,'recorded_at',stamp);
end $$;

revoke all on function authority_enrolment_private.source_context(uuid,text,integer,date),
 authority_enrolment_private.legislative_directory(uuid),
 public.authority_legislative_change(uuid,integer,text,text,text,integer) from public,anon,authenticated,service_role;
grant execute on function public.authority_legislative_change(uuid,integer,text,text,text,integer) to authenticated;
