-- 4.8N.3C. Local dates describe preview availability only. No activation or enrolment changes.
create or replace function authority_enrolment_private.valid_rule_facts(f jsonb) returns boolean
language plpgsql immutable set search_path='' as $$
declare k text; v jsonb;
begin
 if jsonb_typeof(f) is distinct from 'object' then return false;end if;
 for k,v in select * from jsonb_each(f) loop
  if k='sc_route' then
   if jsonb_typeof(v)<>'number' or v::text not in ('1','2','3') then return false;end if;
  elsif k in ('grade','age') then
   if jsonb_typeof(v)<>'number' or v::text !~ '^[0-9]{1,2}$' or v::int>(case when k='grade' then 13 else 25 end) then return false;end if;
  elsif k in ('continuing','selected','special_school','nsw_prior','wa_leaver','wa_new_year','nt_request','nt_change','nt_senior','fl_notice','fl_end','nc_request','va_scope','va_probation','wa_transfer','wa_progress','or_standard','or_activity','or_request','mn_scope','mn_low','nh_trigger','wv_notice','wv_low','wv_repeat','us_move','ar_late','hi_change','la_bese','md_local','md_change','ne_late','nd_exception','oh_withdraw','wi_late','ga_test','ma_evaluation','ri_home_test','ri_online','pa_idea','ny_deficiency','ny_probation','attendance_order','sc_withdrawal','welsh_placement','welsh_roll','welsh_aln','ni_on_roll','ni_statement','act_request','previous_school','district_service','approved_exemption') then
   if jsonb_typeof(v)<>'boolean' then return false;end if;
  else return false;end if;
 end loop;
 return true;
end $$;
create or replace function authority_enrolment_private.validate_pack() returns trigger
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
    or (w ? 'calculation' and (jsonb_typeof(w->'calculation')<>'string' or w->>'calculation' not in
       ('three_months_before','three_months_after','last_february_friday','approval_anniversary','07-15','07-31','08-15','08-30','09-01','10-05','10-15') or w->>'start'<>'0' or w->>'end'<>'0'))
    or w-array['anchor','start','end','calculation']<>'{}'::jsonb
    or coalesce(w->>'anchor','') not in ('expiry','registration','request','us_year','us_start','us_residence','us_receipt','us_exit','us_term','us_approval','term_end','departure','school_year','change_date')
    or exists(select from jsonb_each(w) x where x.key not in ('anchor','calculation') and
      (jsonb_typeof(x.value)<>'number' or x.value::text !~ '^-?[0-9]{1,4}$'))
    or (w->>'start')::int>(w->>'end')::int then raise invalid_parameter_value;end if;
  end if;
 end loop;
 return new;
end $$;
create or replace function authority_enrolment_private.evaluate_pack(p_profile text,p_revision integer,p_day date,p_inputs jsonb)
returns jsonb language plpgsql stable set search_path='' as $$
declare p authority_enrolment_private.rule_packs; facts jsonb:=coalesce(p_inputs->'facts','{}');
 anchors jsonb:=coalesce(p_inputs->'dates','{}'); switches jsonb:=coalesce(p_inputs->'local','{}');
 r jsonb; w jsonb; k text; v jsonb; status text; reason text; missing jsonb;
 base date; opens date; due date; items jsonb:='[]'::jsonb; needs_review boolean:=false;
begin
 select * into p from authority_enrolment_private.preview_packs where profile=p_profile and revision=p_revision;
 if not found or p_day is null or not isfinite(p_day) or p_day<p.valid_from or p_day>p.valid_until
 then raise exception using errcode='PT409',message='No matching profile version for this date.';end if;
 if p_profile in ('GB-ENG','US-NY') and p_day<date '2026-12-21' then
  select * into p from authority_enrolment_private.rule_packs where profile=p_profile and revision=p_revision;
 end if;
 if jsonb_typeof(p_inputs) is distinct from 'object' or octet_length(p_inputs::text)>8192
 or p_inputs-array['facts','dates','local']<>'{}'::jsonb
 or not authority_enrolment_private.valid_rule_facts(facts) or jsonb_typeof(anchors)<>'object'
 or jsonb_typeof(switches)<>'object' then raise invalid_parameter_value;end if;
 for k,v in select * from jsonb_each(facts) loop
  if not exists(select from jsonb_array_elements(p.rules) x where (x->'when') ? k) then raise invalid_parameter_value;end if;
 end loop;
 for k,v in select * from jsonb_each(anchors) loop
  if not (p_profile='US-LA' and k='us_year') and not exists(select from jsonb_array_elements(p.rules) x where x#>>'{window,anchor}'=k)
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
    -- Calendar deadlines are not fixed 90-day periods. A due-only rule has no inferred opening.
    case w->>'calculation'
     when 'approval_anniversary' then
      opens:=null;
      if anchors ? 'us_year' then
       due:=greatest((base+interval '1 year')::date,make_date(extract(year from (anchors->>'us_year')::date)::int,10,1));
      else
       due:=null;missing:='["us_year"]';status:='review';reason:='Confirm the calendar year of the October deadline.';
      end if;
     when '07-15','07-31','08-15','08-30','09-01','10-05','10-15' then
      opens:=null;
      due:=make_date(extract(year from base)::int,left(w->>'calculation',2)::int,right(w->>'calculation',2)::int);
     when 'three_months_before' then opens:=null;due:=(base-interval '3 months')::date;
     when 'three_months_after' then due:=(base+interval '3 months')::date;
     when 'last_february_friday' then
      opens:=null;due:=make_date(extract(year from base)::int,3,1)-1;
      due:=due-((extract(isodow from due)::int+2)%7);
     else
      if w->>'anchor'='us_start' and (w->>'end')::int < 0 then opens:=null;end if;
    end case;
    if due is null then status:='review';
    elsif p_day<opens then status:='upcoming';reason:='The window has not opened.';
    elsif p_day>due then status:='review';reason:='Window passed. Refer for human review without automatic refusal.';
    elsif opens is null then status:='required';reason:='Confirm the due date against the current authority record.';
    else status:='in_window';reason:='Within the inclusive date window.';end if;
   end if;
  end if;
  if p_profile='AU-WA' and r->>'id' in ('leaving','new_year') and facts @> '{"wa_leaver":true,"wa_new_year":true}' then
   status:='review';reason:='Both timing routes were selected. Confirm the applicable date with the regional office.';opens:=null;due:=null;
  end if;
  if status='review' then needs_review:=true;end if;
  items:=items||jsonb_build_array(r||jsonb_build_object('status',status,'reason',reason,'missing',missing,'opens',opens,'due',due));
 end loop;
 return jsonb_build_object('engine',1,'preview',true,'profile',p.profile,'revision',p.revision,'zone',p.zone,
  'source',p.source,'url',p.source_url,'day',p_day,'review',needs_review,'items',items);
end $$;

create temporary table notification_refs (region text primary key,title text,url text,summary text,transition_note text) on commit drop;
insert into notification_refs values
 ('US-AR','Arkansas home school rules, 6 CAR 33','https://dese.ade.arkansas.gov/Files/Home_Schools_6CARpt.33_Legal.pdf','Check annual notice and the five school day withdrawal rule.','Distinguish district moves from late withdrawals.'),
 ('US-CO','Colorado CDE home schooling FAQ','https://www.cde.state.co.us/node/772','Nonpublic home-based instruction has day and average contact time requirements.','Confirm the route and district receiving notice.'),
 ('US-DE','Delaware annual reporting and data','https://education.delaware.gov/families/k12/homeschools-and-private-schools/annual-reporting/','Separate year-end attendance and autumn enrolment returns.','Confirm nonpublic school registration before withdrawal.'),
 ('US-GA','Georgia Department of Education home study','https://gadoe.org/parent-family-resources/home-school/','Use a Declaration of Intent for initial and subsequent years.','Keep annual progress reports separate from state notice.'),
 ('US-HI','Hawaii DOE home school guidance','https://hawaiipublicschools.org/enrolling-in-school/homeschool/','File Form 4140 or a letter and report progress annually.','Refile on a school area change or transition to another school level.'),
 ('US-KY','Kentucky KRS 159.160','https://apps.legislature.ky.gov/law/Statutes/statute.aspx?id=3644','Report pupils to the superintendent within two weeks of school year start.','Confirm district reporting arrangements for midyear changes.'),
 ('US-LA','Louisiana home study options','https://doe.louisiana.gov/docs/default-source/school-choice/louisiana-home-study-options.pdf','Distinguish BESE approval and nonpublic school registration.','Only the approved route uses the BESE renewal calculation.'),
 ('US-MD','Maryland COMAR 13A.10 home instruction','https://regs.maryland.gov/us/md/exec/comar/13A.10/index.full.html','Confirm supervision, advance consent form and annual verification.','Local portfolio reviews and institutional supervision differ.'),
 ('US-NE','Nebraska exempt school program','https://www.education.ne.gov/fos/exempt-schools/','Check the annual Rule 13 filing and monitor eligibility.','Apply the revised provider and monitor restrictions from 18 July 2026.'),
 ('US-ND','North Dakota Century Code 15.1-23','https://ndlegis.gov/cencode/t15-1c23.pdf','Check the supervising parent statement and testing provisions.','Separate ordinary advance notice from the district residence rule.'),
 ('US-OH','Ohio Revised Code 3321.042','https://codes.ohio.gov/ohio-revised-code/section-3321.042','Check each five calendar day notice event and the August annual return.','Receipt triggers a separate superintendent acknowledgement.'),
 ('US-WI','Wisconsin DPI home education FAQ','https://dpi.wi.gov/sites/default/files/imce/parental-education-options/Home-Based/home-faq-2022-9.pdf','File or update PI-1206 for the applicable year.','Confirm withdrawal timing, address changes and district moves.');
insert into authority_enrolment_private.legal_sources(jurisdiction,source_id,version,previous_version,title,kind,scope_note,status,url,researched_on,review_due,amendment)
select region,region||'-KB',2,1,title,case when region not in ('US-AR','US-ND','US-KY','US-MD','US-OH') then 'guidance' else 'legislation' end,
 summary,'reference',url,'2026-12-21','2027-03-21',transition_note from notification_refs;
insert into authority_enrolment_private.knowledge_editions
select r.region,2,k.source_id,2,k.topic,r.title,r.summary,r.transition_note,
 case when r.region='US-NE' then date '2026-07-18' end,date '2026-12-21',date '2027-03-21'
 from notification_refs r join authority_enrolment_private.knowledge_editions k on k.jurisdiction=r.region and k.edition=1;
insert into authority_enrolment_private.legal_sources(jurisdiction,source_id,version,title,kind,scope_note,status,url,researched_on,review_due) values
 ('US-AR','US-AR-FILING-KB',1,'Arkansas annual notice','guidance','Arkansas annual notice','reference','https://dese.ade.arkansas.gov/Offices/office-of-school-choice-and-parent-empowerment/home-schools/notice-of-intent','2026-12-21','2027-03-21'),
 ('US-DE','US-DE-FILING-KB',1,'Delaware registration and withdrawal','guidance','Delaware registration and withdrawal','reference','https://education.delaware.gov/wp-content/uploads/2023/07/NEW-NPS-Info-Packet-updated-07102023.pdf','2026-12-21','2027-03-21'),
 ('US-HI','US-HI-FILING-KB',1,'Hawaii home school FAQ','guidance','Hawaii home school FAQ','reference','https://hawaiipublicschools.org/wp-content/uploads/FAQ-02-2026.pdf','2026-12-21','2027-03-21'),
 ('US-KY','US-KY-FILING-KB',1,'Kentucky private school records','guidance','Kentucky private school records','reference','https://www.education.ky.gov/comm/newtoKY/Pages/Kentucky-Enrollment-Requirements.aspx','2026-12-21','2027-03-21'),
 ('US-LA','US-LA-FILING-KB',1,'Louisiana RS 17:236.1','legislation','Louisiana RS 17:236.1','reference','https://legis.la.gov/Legis/Law.aspx?d=80346','2026-12-21','2027-03-21'),
 ('US-NE','US-NE-FILING-KB',1,'Nebraska 2026–27 exempt school FAQ','guidance','Nebraska 2026–27 exempt school FAQ','reference','https://www.education.ne.gov/wp-content/uploads/2026/06/2627ESP_FAQs.pdf','2026-12-21','2027-03-21'),
 ('US-WI','US-WI-FILING-KB',1,'Wisconsin PI-1206 program criteria','guidance','Wisconsin PI-1206 program criteria','reference','https://dpi.wi.gov/sites/default/files/imce/parental-education-options/pdf/PI-1206_sample_form.pdf','2026-12-21','2027-03-21'),
 ('US-ND','US-ND-FILING-KB',1,'North Dakota statement of intent','guidance','North Dakota statement of intent','reference','https://www.nd.gov/dpi/sites/default/files/documents/SFN%20Forms/SFN16909.pdf','2026-12-21','2027-03-21');

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Compulsory age home education','America/Chicago','2026-12-21','2028-12-31',l.title,l.url,$rules$[
 {"id": "access", "module": "records", "label": "Restrict access to authorised records", "basis": "MyLearna platform policy", "owner": "platform", "mode": "safeguard"},
 {"id": "annual", "module": "reporting", "label": "File the academic year notice by 15 August", "basis": "Use the correct annual form with the resident district. The upcoming year normally opens on 1 June. Check a later start or move separately.", "owner": "family", "mode": "required", "window": {"anchor": "us_year", "start": 0, "end": 0, "calculation": "08-15"}, "when": {"us_move": false, "ar_late": false}, "handling": "submit"},
 {"id": "late", "module": "reporting", "label": "Allow five school days before public school withdrawal", "basis": "For a post-deadline transfer check the district calendar and any authorised waiver. Confirm restrictions before withdrawing. No calendar-day countdown applies.", "owner": "family", "mode": "required", "when": {"ar_late": true}, "handling": "submit"},
 {"id": "move", "module": "reporting", "label": "File the current notice in the new district within 30 calendar days", "basis": "Measure from establishing residency during the school year. Check the superintendent’s filing process.", "owner": "family", "mode": "required", "window": {"anchor": "us_residence", "start": 0, "end": 30}, "when": {"us_move": true}, "handling": "submit"},
 {"id": "approval", "module": "conditions", "label": "Treat a notice as enrolment in a state teaching program", "basis": "The filing records parental responsibility and does not enrol the child in a teaching service.", "owner": "authority", "mode": "prohibited"}
]$rules$::jsonb
from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
where j.code='US-AR' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Compulsory age home education','America/Denver','2026-12-20','2028-12-31',l.title,l.url,$rules$[
 {"id": "access", "module": "records", "label": "Restrict access to authorised records", "basis": "MyLearna platform policy", "owner": "platform", "mode": "safeguard"},
 {"id": "initial", "module": "reporting", "label": "Give written notice at least 14 days before establishing home education", "basis": "Use a Colorado school district. Identify the learner, age, residence and planned attendance hours. Confirm notice age and any special attendance proceedings.", "owner": "family", "mode": "required", "window": {"anchor": "us_start", "start": -14, "end": -14}, "when": {"continuing": false}, "handling": "submit"},
 {"id": "annual", "module": "reporting", "label": "Renew the notice annually", "basis": "Check the receiving district and the applicable attendance ages. This profile covers the nonpublic home-based route.", "owner": "family", "mode": "required", "when": {"continuing": true}, "handling": "submit"},
 {"id": "term", "module": "attendance", "label": "Provide at least 172 days averaging four instructional contact hours", "basis": "The average applies across instructional days. Check required subjects including civics and the US Constitution.", "owner": "family", "mode": "required"},
 {"id": "records", "module": "records", "label": "Keep attendance, immunisation and evaluation records", "basis": "For a district records request check probable cause and fourteen days of written notice before production.", "owner": "family", "mode": "required", "handling": "private"},
 {"id": "evaluation_3", "module": "evaluation", "label": "Arrange grade 3 evaluation and file results", "basis": "Submit to the notified district or an independent or parochial Colorado school. If using the latter, identify that school to the district.", "owner": "family", "mode": "required", "when": {"grade": 3}, "handling": "submit", "choices": ["Nationally standardised achievement test", "Evaluation by a qualified person"]},
 {"id": "evaluation_5", "module": "evaluation", "label": "Arrange grade 5 evaluation and file results", "basis": "Submit to the notified district or an independent or parochial Colorado school. If using the latter, identify that school to the district.", "owner": "family", "mode": "required", "when": {"grade": 5}, "handling": "submit", "choices": ["Nationally standardised achievement test", "Evaluation by a qualified person"]},
 {"id": "evaluation_7", "module": "evaluation", "label": "Arrange grade 7 evaluation and file results", "basis": "Submit to the notified district or an independent or parochial Colorado school. If using the latter, identify that school to the district.", "owner": "family", "mode": "required", "when": {"grade": 7}, "handling": "submit", "choices": ["Nationally standardised achievement test", "Evaluation by a qualified person"]},
 {"id": "evaluation_9", "module": "evaluation", "label": "Arrange grade 9 evaluation and file results", "basis": "Submit to the notified district or an independent or parochial Colorado school. If using the latter, identify that school to the district.", "owner": "family", "mode": "required", "when": {"grade": 9}, "handling": "submit", "choices": ["Nationally standardised achievement test", "Evaluation by a qualified person"]},
 {"id": "evaluation_11", "module": "evaluation", "label": "Arrange grade 11 evaluation and file results", "basis": "Submit to the notified district or an independent or parochial Colorado school. If using the latter, identify that school to the district.", "owner": "family", "mode": "required", "when": {"grade": 11}, "handling": "submit", "choices": ["Nationally standardised achievement test", "Evaluation by a qualified person"]}
]$rules$::jsonb
from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
where j.code='US-CO' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Compulsory age home education','America/New_York','2026-12-21','2028-12-31',l.title,l.url,$rules$[
 {"id": "access", "module": "records", "label": "Restrict access to authorised records", "basis": "MyLearna platform policy", "owner": "platform", "mode": "safeguard"},
 {"id": "opening", "module": "reporting", "label": "Open the nonpublic school and enrol the learner", "basis": "Use the Delaware nonpublic school application. Obtain the acknowledgement letter for withdrawal from the prior school.", "owner": "family", "mode": "required", "when": {"continuing": false}, "handling": "submit"},
 {"id": "attendance", "module": "reporting", "label": "Report year-end attendance by 31 July", "basis": "The school administrator files the annual attendance return through the state application. Check the active school record.", "owner": "family", "mode": "required", "window": {"anchor": "us_year", "start": 0, "end": 0, "calculation": "07-31"}, "handling": "submit"},
 {"id": "enrolment", "module": "reporting", "label": "Report enrolment by 5 October", "basis": "Report the count as of the last school day in September. This is separate from the attendance return.", "owner": "family", "mode": "required", "window": {"anchor": "us_year", "start": 0, "end": 0, "calculation": "10-05"}, "handling": "submit"}
]$rules$::jsonb
from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
where j.code='US-DE' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Compulsory age home education','America/New_York','2026-12-21','2028-12-31',l.title,l.url,$rules$[
 {"id": "access", "module": "records", "label": "Restrict access to authorised records", "basis": "MyLearna platform policy", "owner": "platform", "mode": "safeguard"},
 {"id": "initial", "module": "reporting", "label": "Declare home study within 30 days of establishing the program", "basis": "Submit to the Georgia Department of Education. Keep the declaration for verification.", "owner": "family", "mode": "required", "window": {"anchor": "us_start", "start": 0, "end": 30}, "when": {"continuing": false}, "handling": "submit"},
 {"id": "renew", "module": "reporting", "label": "Renew the declaration by 1 September", "basis": "Submit annually for continued home study.", "owner": "family", "mode": "required", "window": {"anchor": "us_year", "start": 0, "end": 0, "calculation": "09-01"}, "when": {"continuing": true}, "handling": "submit"},
 {"id": "term", "module": "attendance", "label": "Plan 180 instructional days of at least 4½ hours each", "basis": "Use a twelve-month period. Check the physical inability exception separately. Verify instructor qualifications and teach reading, language arts, mathematics, social studies and science.", "owner": "family", "mode": "required"},
 {"id": "progress", "module": "records", "label": "Write an annual progress report for each required subject", "basis": "Retain reports for at least three years. Keep them separate from the annual declaration.", "owner": "family", "mode": "required", "handling": "private"},
 {"id": "test", "module": "evaluation", "label": "Complete the periodic national achievement assessment", "basis": "Begin at the end of grade 3 and test at least every three years thereafter. Confirm the last assessment date and qualified consultation. Retain results privately.", "owner": "family", "mode": "required", "when": {"ga_test": true}, "handling": "private"}
]$rules$::jsonb
from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
where j.code='US-GA' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Compulsory age home education','Pacific/Honolulu','2026-12-20','2028-12-31',l.title,l.url,$rules$[
 {"id": "access", "module": "records", "label": "Restrict access to authorised records", "basis": "MyLearna platform policy", "owner": "platform", "mode": "safeguard"},
 {"id": "notice", "module": "reporting", "label": "Notify the school principal of home instruction", "basis": "Use Form 4140 or a letter of intent. Confirm the designated receiving school before withdrawal.", "owner": "family", "mode": "required", "when": {"continuing": false}, "handling": "submit", "choices": ["Form 4140", "Letter of intent"]},
 {"id": "transition", "module": "reporting", "label": "Submit fresh notice to the new principal", "basis": "Refile after moving into another school area or transitioning to another school level.", "owner": "family", "mode": "required", "when": {"continuing": true, "hi_change": true}, "handling": "submit"},
 {"id": "progress", "module": "reporting", "label": "Provide an annual progress report to the school", "basis": "Check acceptable evidence with the responsible school. Eligible scores can also serve as the annual report.", "owner": "family", "mode": "required", "handling": "submit"},
 {"id": "test_3", "module": "evaluation", "label": "Confirm grade 3 testing", "basis": "Confirm the required assessment and score delivery with the school. Check available school testing or permitted private testing.", "owner": "family", "mode": "required", "when": {"grade": 3}},
 {"id": "test_5", "module": "evaluation", "label": "Confirm grade 5 testing", "basis": "Confirm the required assessment and score delivery with the school. Check available school testing or permitted private testing.", "owner": "family", "mode": "required", "when": {"grade": 5}},
 {"id": "test_8", "module": "evaluation", "label": "Confirm grade 8 testing", "basis": "Confirm the required assessment and score delivery with the school. Check available school testing or permitted private testing.", "owner": "family", "mode": "required", "when": {"grade": 8}},
 {"id": "test_10", "module": "evaluation", "label": "Confirm grade 10 testing", "basis": "Confirm the required assessment and score delivery with the school. The home education rule specifies grade 10 despite the public assessment schedule using grade 11. Verify arrangements early.", "owner": "family", "mode": "required", "when": {"grade": 10}},
 {"id": "annual", "module": "conditions", "label": "Require a fresh intent solely because another year begins", "basis": "The annual progress report does not itself trigger a new intent notice.", "owner": "authority", "mode": "prohibited"}
]$rules$::jsonb
from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
where j.code='US-HI' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Compulsory age home education','America/New_York','2026-12-21','2028-12-31',l.title,l.url,$rules$[
 {"id": "access", "module": "records", "label": "Restrict access to authorised records", "basis": "MyLearna platform policy", "owner": "platform", "mode": "safeguard"},
 {"id": "annual", "module": "reporting", "label": "Report enrolment within two weeks of school year start", "basis": "Send names, ages and residences to the superintendent under KRS 159.160. Confirm the relevant start date and any midyear procedure with the district.", "owner": "family", "mode": "required", "window": {"anchor": "us_term", "start": 0, "end": 14}, "handling": "submit"},
 {"id": "register", "module": "records", "label": "Maintain attendance and scholarship progress reports", "basis": "Use the private school record requirements. Keep records available for lawful inspection and confirm local reporting procedures.", "owner": "family", "mode": "required", "handling": "private"},
 {"id": "term", "module": "attendance", "label": "Check the instructional term against Kentucky private school rules", "basis": "Confirm school classification, applicable hours and attendance days with the district before applying a numerical minimum. Keep a calendar of instruction in the required subjects.", "owner": "family", "mode": "required"}
]$rules$::jsonb
from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
where j.code='US-KY' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Compulsory age home education','America/Chicago','2026-12-21','2028-12-31',l.title,l.url,$rules$[
 {"id": "access", "module": "records", "label": "Restrict access to authorised records", "basis": "MyLearna platform policy", "owner": "platform", "mode": "safeguard"},
 {"id": "initial", "module": "reporting", "label": "Apply for BESE approval within 15 days of commencement", "basis": "Include the certified birth record required for the initial application. Confirm current documentation requirements with LDOE.", "owner": "family", "mode": "required", "window": {"anchor": "us_start", "start": 0, "end": 15}, "when": {"la_bese": true, "continuing": false}, "handling": "submit"},
 {"id": "renew", "module": "reporting", "label": "Renew by the later of 1 October or the approval anniversary", "basis": "Enter the calendar year of the October deadline and the applicable approval date. Confirm the renewal cycle, especially after repeated approvals. Submit the packet or eligible alternative evidence.", "owner": "family", "mode": "required", "window": {"anchor": "us_approval", "start": 0, "end": 0, "calculation": "approval_anniversary"}, "when": {"la_bese": true, "continuing": true}, "handling": "submit"},
 {"id": "term", "module": "attendance", "label": "Maintain 180 instructional days on the approved route", "basis": "Provide a sustained curriculum of the required quality and retain evidence for renewal.", "owner": "family", "mode": "required", "when": {"la_bese": true}},
 {"id": "nonpublic", "module": "reporting", "label": "Register the nonpublic school and report enrolment", "basis": "For the nonpublic route not seeking approval, use the state attendance submission process annually. For withdrawal confirm the ten-day confirmation letter procedure with the former school.", "owner": "family", "mode": "required", "when": {"la_bese": false}, "handling": "submit"}
]$rules$::jsonb
from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
where j.code='US-LA' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Compulsory age home education','America/New_York','2026-12-21','2028-12-31',l.title,l.url,$rules$[
 {"id": "access", "module": "records", "label": "Restrict access to authorised records", "basis": "MyLearna platform policy", "owner": "platform", "mode": "safeguard"},
 {"id": "initial", "module": "reporting", "label": "Submit the prescribed form at least 15 days before starting", "basis": "File with the local superintendent and identify the supervision arrangement.", "owner": "family", "mode": "required", "window": {"anchor": "us_start", "start": -15, "end": -15}, "when": {"continuing": false}, "handling": "submit"},
 {"id": "verify", "module": "reporting", "label": "Verify continuation before the school year begins", "basis": "Verify annually with the local superintendent or the applicable supervising institution.", "owner": "family", "mode": "required", "when": {"continuing": true}, "handling": "submit"},
 {"id": "change", "module": "reporting", "label": "Notify the supervisor of a status change", "basis": "Inform the local superintendent or the supervising institution when the child’s home instruction status changes.", "owner": "family", "mode": "required", "when": {"md_change": true}, "handling": "submit"},
 {"id": "term", "module": "attendance", "label": "Provide regular, thorough instruction of sufficient duration", "basis": "Cover the studies ordinarily taught at the learner’s age. Confirm the applicable supervision requirements rather than imposing a fixed hour quota.", "owner": "family", "mode": "required"},
 {"id": "portfolio", "module": "portfolio", "label": "Arrange semester portfolio reviews", "basis": "Agree timing and location with the local reviewer. Check the college transcript alternative for applicable courses. Local reviews are limited to three per school year.", "owner": "family", "mode": "required", "when": {"md_local": true}, "handling": "inspect"},
 {"id": "institution", "module": "program", "label": "Confirm recognised institutional supervision", "basis": "Verify eligibility and evidence arrangements under COMAR 13A.10.01.05. Do not import the local portfolio timetable.", "owner": "family", "mode": "required", "when": {"md_local": false}}
]$rules$::jsonb
from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
where j.code='US-MD' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Compulsory age home education','America/Chicago','2026-12-21','2028-12-31',l.title,l.url,$rules$[
 {"id": "access", "module": "records", "label": "Restrict access to authorised records", "basis": "MyLearna platform policy", "owner": "platform", "mode": "safeguard"},
 {"id": "annual", "module": "reporting", "label": "File the exempt school documents by 15 July", "basis": "The parent representative files with NDE for each operating year. Verify current forms and the July to June reporting period.", "owner": "family", "mode": "required", "window": {"anchor": "us_year", "start": 0, "end": 0, "calculation": "07-15"}, "when": {"ne_late": false}, "handling": "submit"},
 {"id": "late", "module": "reporting", "label": "File promptly for a qualifying post-deadline start", "basis": "Check Rule 13 for a new resident after 15 July or a switch from an approved or accredited school. Confirm withdrawal sequencing with NDE.", "owner": "family", "mode": "required", "when": {"ne_late": true}, "handling": "submit"},
 {"id": "eligibility", "module": "eligibility", "label": "Check monitor and instructor eligibility", "basis": "From 18 July 2026 check the specified felony exclusions under §79-1601(5)(b). Record confirmation through the designated process without entering conviction details here.", "owner": "family", "mode": "required"},
 {"id": "term", "module": "attendance", "label": "Plan 1,032 hours for K–8 or 1,080 hours for grades 9–12", "basis": "Use the applicable grade band and July–June reporting period. Confirm proration separately for a partial year.", "owner": "family", "mode": "required"}
]$rules$::jsonb
from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
where j.code='US-NE' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Compulsory age home education','America/Chicago','2026-12-21','2028-12-31',l.title,l.url,$rules$[
 {"id": "access", "module": "records", "label": "Restrict access to authorised records", "basis": "MyLearna platform policy", "owner": "platform", "mode": "safeguard"},
 {"id": "initial", "module": "reporting", "label": "File at least five days before home education begins", "basis": "Send the statement to the resident superintendent or applicable county official. Check qualifications and any monitoring requirement.", "owner": "family", "mode": "required", "window": {"anchor": "us_start", "start": -5, "end": -5}, "when": {"continuing": false, "us_move": false}, "handling": "submit"},
 {"id": "move", "module": "reporting", "label": "File within fourteen days of establishing district residence", "basis": "Use the residence date and confirm the receiving official.", "owner": "family", "mode": "required", "window": {"anchor": "us_residence", "start": 0, "end": 14}, "when": {"us_move": true}, "handling": "submit"},
 {"id": "annual", "module": "reporting", "label": "File the statement each subsequent year", "basis": "Include required instructor, learner and program information and any timely test exception documentation.", "owner": "family", "mode": "required", "when": {"continuing": true, "us_move": false}, "handling": "submit"},
 {"id": "term", "module": "attendance", "label": "Provide four hours each day for at least 175 days", "basis": "Teach the required subjects and keep course and academic assessment records.", "owner": "family", "mode": "required"},
 {"id": "test_4", "module": "evaluation", "label": "Arrange grade 4 assessment and file results", "basis": "Check the district or requested nationally normed test and administrator qualifications. Confirm any valid exception with supporting documentation at statement filing.", "owner": "family", "mode": "required", "when": {"grade": 4, "nd_exception": false}, "handling": "submit"},
 {"id": "test_6", "module": "evaluation", "label": "Arrange grade 6 assessment and file results", "basis": "Check the district or requested nationally normed test and administrator qualifications. Confirm any valid exception with supporting documentation at statement filing.", "owner": "family", "mode": "required", "when": {"grade": 6, "nd_exception": false}, "handling": "submit"},
 {"id": "test_8", "module": "evaluation", "label": "Arrange grade 8 assessment and file results", "basis": "Check the district or requested nationally normed test and administrator qualifications. Confirm any valid exception with supporting documentation at statement filing.", "owner": "family", "mode": "required", "when": {"grade": 8, "nd_exception": false}, "handling": "submit"},
 {"id": "test_10", "module": "evaluation", "label": "Arrange grade 10 assessment and file results", "basis": "Check the district or requested nationally normed test and administrator qualifications. Confirm any valid exception with supporting documentation at statement filing.", "owner": "family", "mode": "required", "when": {"grade": 10, "nd_exception": false}, "handling": "submit"},
 {"id": "exception", "module": "reporting", "label": "Document the claimed test exception with the statement", "basis": "Confirm the qualifying objection or instructor eligibility and file any required documentation at the same time as the statement.", "owner": "family", "mode": "required", "when": {"nd_exception": true}, "handling": "submit"}
]$rules$::jsonb
from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
where j.code='US-ND' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Compulsory age home education','America/New_York','2026-12-21','2028-12-31',l.title,l.url,$rules$[
 {"id": "access", "module": "records", "label": "Restrict access to authorised records", "basis": "MyLearna platform policy", "owner": "platform", "mode": "safeguard"},
 {"id": "start", "module": "reporting", "label": "Check the five-calendar-day deadline after starting home education", "basis": "Send the resident superintendent the parent name and address, child name and subject assurance. Coordinate overlapping triggers in one notice where applicable. Exemption starts upon receipt.", "owner": "family", "mode": "required", "window": {"anchor": "us_start", "start": 0, "end": 5}, "when": {"continuing": false}, "handling": "submit"},
 {"id": "move", "module": "reporting", "label": "Check the five-calendar-day deadline after moving districts", "basis": "Send the resident superintendent the parent name and address, child name and subject assurance. Coordinate overlapping triggers in one notice where applicable. Exemption starts upon receipt.", "owner": "family", "mode": "required", "window": {"anchor": "us_residence", "start": 0, "end": 5}, "when": {"us_move": true}, "handling": "submit"},
 {"id": "withdraw", "module": "reporting", "label": "Check the five-calendar-day deadline after withdrawing from school", "basis": "Send the resident superintendent the parent name and address, child name and subject assurance. Coordinate overlapping triggers in one notice where applicable. Exemption starts upon receipt.", "owner": "family", "mode": "required", "window": {"anchor": "us_exit", "start": 0, "end": 5}, "when": {"oh_withdraw": true}, "handling": "submit"},
 {"id": "annual", "module": "reporting", "label": "Notify the superintendent by 30 August each subsequent year", "basis": "Confirm resident district details. Provide instruction in English language arts, mathematics, science, history, government and social studies.", "owner": "family", "mode": "required", "window": {"anchor": "us_year", "start": 0, "end": 0, "calculation": "08-30"}, "when": {"continuing": true}, "handling": "submit"},
 {"id": "ack", "module": "correspondence", "label": "Acknowledge the notice within fourteen calendar days", "basis": "The superintendent sends written acknowledgement after receipt. The family does not need to await acknowledgement for the exemption to take effect.", "owner": "authority", "mode": "required", "window": {"anchor": "us_receipt", "start": 0, "end": 14}}
]$rules$::jsonb
from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
where j.code='US-OH' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Compulsory age home education','America/Chicago','2026-12-21','2028-12-31',l.title,l.url,$rules$[
 {"id": "access", "module": "records", "label": "Restrict access to authorised records", "basis": "MyLearna platform policy", "owner": "platform", "mode": "safeguard"},
 {"id": "annual", "module": "reporting", "label": "Submit PI-1206 by 15 October", "basis": "File the annual enrolment report in HOMER. The new reporting year opens 1 July. Check withdrawal timing before leaving school.", "owner": "family", "mode": "required", "window": {"anchor": "us_year", "start": 0, "end": 0, "calculation": "10-15"}, "when": {"wi_late": false}, "handling": "submit"},
 {"id": "late", "module": "reporting", "label": "Submit or update PI-1206 by the withdrawal date", "basis": "When withdrawing after 15 October, submit or update before or on the withdrawal date. Keep a copy.", "owner": "family", "mode": "required", "when": {"wi_late": true}, "handling": "submit"},
 {"id": "move", "module": "reporting", "label": "Update the existing report after a district move", "basis": "Correct the resident district and applicable enrolment information in HOMER.", "owner": "family", "mode": "required", "when": {"us_move": true}, "handling": "submit"},
 {"id": "term", "module": "attendance", "label": "Provide at least 875 instructional hours per school year", "basis": "Maintain a sequential curriculum covering reading, language arts, mathematics, social studies, science and health. Keep a calendar to track instruction.", "owner": "family", "mode": "required"}
]$rules$::jsonb
from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
where j.code='US-WI' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.framework_sources
select jurisdiction,1,source_id,version from authority_enrolment_private.legal_sources
where jurisdiction in (select region from notification_refs) and
 ((source_id=jurisdiction||'-KB' and version=2) or (source_id=jurisdiction||'-FILING-KB' and version=1));
do $$begin
 if (select count(*) from authority_enrolment_private.preview_packs where profile in (select region from notification_refs))<>12
 then raise exception 'Missing notification profiles';end if;
end $$;
create or replace function authority_enrolment_private.baseline_rule(region text,r jsonb,full_period boolean)
returns jsonb language sql stable set search_path='' as $$
 with classified as (
  select case
   when r->>'id'='access' and r->>'mode'='safeguard' then 'privacy'
   when region='US-NY' and r->>'id' ~ '^hours_([1-9]|1[0-2])$' then 'hours'
   when region='AU-TAS' and r->>'id'='renewal' then 'renewal'
   when region='AU-QLD' and r->>'id'='progress' or region='US-NY' and r->>'id'='quarterly' then 'reports'
   when region='AU-QLD' and r->>'id'='template' then 'templates'
   when region='AU-QLD' and r->>'id'='next_program' or region='US-NY' and r->>'id'='plan'
     or region='US-TX' and r->>'id'='planning' then 'planning'
   when region='AU-VIC' and r->>'id'='area' or region='GB-ENG' and r->>'id'='curriculum' then 'curriculum'
   when region='AU-VIC' and r->>'id'='review' then 'review'
   when region='AU-VIC' and r->>'id'='review_meeting' then 'coordination'
   when region='GB-ENG' and r->>'id'='suitable' then 'provision'
   when region='GB-ENG' and r->>'id'='withdrawal' then 'withdrawal'
   when region='US-TX' and r->>'id'='agency' or region='US-NY' and r->>'id'='intent' then 'entry'
   when region='US-NY' and r->>'id'='annual' then 'assessment'
   else case region||'/'||(r->>'id')
    when 'AU-NSW/application' then 'entry'
    when 'AU-NSW/enrolment' then 'withdrawal'
    when 'AU-NSW/plan' then 'planning'
    when 'AU-NSW/tracking' then 'records'
    when 'AU-NSW/renewal' then 'renewal'
    when 'AU-NSW/lead' then 'timing'
    when 'AU-ACT/application' then 'entry'
    when 'AU-ACT/intent' then 'planning'
    when 'AU-ACT/records' then 'records'
    when 'AU-ACT/materials' then 'records'
    when 'AU-ACT/progress' then 'reports'
    when 'AU-ACT/renewal' then 'renewal'
    when 'AU-SA/application' then 'entry'
    when 'AU-SA/plan' then 'planning'
    when 'AU-SA/tracking' then 'records'
    when 'AU-SA/resources' then 'provision'
    when 'AU-SA/social' then 'provision'
    when 'AU-SA/renewal' then 'renewal'
    when 'AU-WA/application' then 'entry'
    when 'AU-WA/leaving' then 'entry'
    when 'AU-WA/new_year' then 'entry'
    when 'AU-WA/plan' then 'planning'
    when 'AU-WA/moderation' then 'review'
    when 'AU-WA/annual' then 'review'
    when 'AU-NT/application' then 'entry'
    when 'AU-NT/plan' then 'planning'
    when 'AU-NT/renewal' then 'renewal'
    when 'AU-NT/samples' then 'records'
    when 'AU-NT/senior' then 'weekly'
    when 'AU-NT/response' then 'notices'
    when 'AU-NT/notice' then 'notices'
    when 'GB-SCT/suitable' then 'provision'
    when 'GB-SCT/consent' then 'withdrawal'
    when 'GB-SCT/notify' then 'notices'
    when 'GB-SCT/decision' then 'timing'
    when 'GB-SCT/reason' then 'withdrawal'
    when 'GB-SCT/contact' then 'coordination'
    when 'GB-WLS/suitable' then 'provision'
    when 'GB-WLS/notice' then 'withdrawal'
    when 'GB-WLS/consent' then 'withdrawal'
    when 'GB-WLS/school_return' then 'notices'
    when 'GB-WLS/aln' then 'assessment'
    when 'GB-WLS/curriculum' then 'curriculum'
    when 'GB-NIR/suitable' then 'provision'
    when 'GB-NIR/letter' then 'withdrawal'
    when 'GB-NIR/sa1' then 'records'
    when 'GB-NIR/support' then 'coordination'
    when 'GB-NIR/statement' then 'review'
    when 'GB-ENG/order' then 'withdrawal'
    when 'GB-ENG/mainstream' then 'withdrawal'
    when 'GB-ENG/enquiry' then 'review'
    when 'US-MA/approval' then 'entry'
    when 'US-MA/policy' then 'notices'
    when 'US-MA/plan' then 'planning'
    when 'US-MA/review' then 'review'
    when 'US-MA/written' then 'coordination'
    when 'US-MA/visit' then 'review'
    when 'US-MA/licence' then 'entry'
    when 'US-MA/evaluation' then 'assessment'
    when 'US-RI/approval' then 'entry'
    when 'US-RI/online' then 'planning'
    when 'US-RI/attendance' then 'provision'
    when 'US-RI/register' then 'records'
    when 'US-RI/subjects' then 'curriculum'
    when 'US-RI/progress' then 'review'
    when 'US-RI/tests' then 'records'
    when 'US-RI/reports' then 'notices'
    when 'US-RI/appeal' then 'review'
    when 'US-PA/supervisor' then 'entry'
    when 'US-PA/filing' then 'entry'
    when 'US-PA/approval' then 'entry'
    when 'US-PA/idea' then 'review'
    when 'US-PA/duration' then 'provision'
    when 'US-PA/subjects' then 'curriculum'
    when 'US-PA/portfolio' then 'records'
    when 'US-PA/test_3' then 'assessment'
    when 'US-PA/test_5' then 'assessment'
    when 'US-PA/test_8' then 'assessment'
    when 'US-PA/evaluation' then 'assessment'
    when 'US-NY/materials' then 'notices'
    when 'US-NY/response' then 'review'
    when 'US-NY/revision' then 'planning'
    when 'US-NY/attendance' then 'records'
    when 'US-NY/remediation' then 'review'
    when 'US-FL/notice' then 'notices'
    when 'US-FL/portfolio' then 'records'
    when 'US-FL/annual' then 'assessment'
    when 'US-FL/progress' then 'review'
    when 'US-FL/termination' then 'notices'
    when 'US-FL/upload' then 'review'
    when 'US-NC/notice' then 'notices'
    when 'US-NC/term' then 'provision'
    when 'US-NC/annual' then 'assessment'
    when 'US-NC/results' then 'records'
    when 'US-NC/request' then 'notices'
    when 'US-SC/common' then 'curriculum'
    when 'US-SC/district' then 'entry'
    when 'US-SC/district_report' then 'notices'
    when 'US-SC/district_test' then 'assessment'
    when 'US-SC/scaihs' then 'entry'
    when 'US-SC/association' then 'entry'
    when 'US-SC/association_report' then 'records'
    when 'US-VA/notice' then 'notices'
    when 'US-VA/progress' then 'assessment'
    when 'US-VA/exception' then 'assessment'
    when 'US-VA/remedy' then 'notices'
    when 'US-WA/intent' then 'notices'
    when 'US-WA/qualification' then 'entry'
    when 'US-WA/annual' then 'assessment'
    when 'US-WA/transfer' then 'notices'
    when 'US-WA/support' then 'review'
    when 'US-OR/intent' then 'notices'
    when 'US-OR/test_3' then 'assessment'
    when 'US-OR/test_5' then 'assessment'
    when 'US-OR/test_8' then 'assessment'
    when 'US-OR/test_10' then 'assessment'
    when 'US-OR/scores' then 'notices'
    when 'US-OR/sport' then 'assessment'
    when 'US-MN/report' then 'notices'
    when 'US-MN/annual' then 'assessment'
    when 'US-MN/extra' then 'assessment'
    when 'US-MN/evidence' then 'records'
    when 'US-MN/digital' then 'review'
    when 'US-ME/initial' then 'notices'
    when 'US-ME/term' then 'curriculum'
    when 'US-ME/annual' then 'assessment'
    when 'US-ME/continue' then 'notices'
    when 'US-NH/declare' then 'notices'
    when 'US-NH/choice' then 'entry'
    when 'US-NH/evaluation' then 'review'
    when 'US-NH/calendar' then 'review'
    when 'US-NH/privacy' then 'privacy'
    when 'US-WV/board' then 'entry'
    when 'US-WV/notice' then 'notices'
    when 'US-WV/annual' then 'assessment'
    when 'US-WV/result_3' then 'notices'
    when 'US-WV/result_5' then 'notices'
    when 'US-WV/result_8' then 'notices'
    when 'US-WV/result_11' then 'notices'
    when 'US-WV/support' then 'review'
    when 'US-WV/repeat' then 'notices'
    when 'US-AR/annual' then 'notices'
    when 'US-AR/late' then 'notices'
    when 'US-AR/move' then 'notices'
    when 'US-AR/approval' then 'review'
    when 'US-CO/initial' then 'notices'
    when 'US-CO/annual' then 'notices'
    when 'US-CO/term' then 'provision'
    when 'US-CO/records' then 'records'
    when 'US-CO/evaluation_3' then 'assessment'
    when 'US-CO/evaluation_5' then 'assessment'
    when 'US-CO/evaluation_7' then 'assessment'
    when 'US-CO/evaluation_9' then 'assessment'
    when 'US-CO/evaluation_11' then 'assessment'
    when 'US-DE/opening' then 'notices'
    when 'US-DE/attendance' then 'notices'
    when 'US-DE/enrolment' then 'notices'
    when 'US-GA/initial' then 'notices'
    when 'US-GA/renew' then 'notices'
    when 'US-GA/term' then 'provision'
    when 'US-GA/progress' then 'records'
    when 'US-GA/test' then 'assessment'
    when 'US-HI/notice' then 'notices'
    when 'US-HI/transition' then 'notices'
    when 'US-HI/progress' then 'notices'
    when 'US-HI/test_3' then 'assessment'
    when 'US-HI/test_5' then 'assessment'
    when 'US-HI/test_8' then 'assessment'
    when 'US-HI/test_10' then 'assessment'
    when 'US-HI/annual' then 'review'
    when 'US-KY/annual' then 'notices'
    when 'US-KY/register' then 'records'
    when 'US-KY/term' then 'provision'
    when 'US-LA/initial' then 'notices'
    when 'US-LA/renew' then 'notices'
    when 'US-LA/term' then 'provision'
    when 'US-LA/nonpublic' then 'notices'
    when 'US-MD/initial' then 'notices'
    when 'US-MD/verify' then 'notices'
    when 'US-MD/change' then 'notices'
    when 'US-MD/term' then 'provision'
    when 'US-MD/portfolio' then 'review'
    when 'US-MD/institution' then 'review'
    when 'US-NE/annual' then 'notices'
    when 'US-NE/late' then 'notices'
    when 'US-NE/eligibility' then 'entry'
    when 'US-NE/term' then 'provision'
    when 'US-ND/initial' then 'notices'
    when 'US-ND/move' then 'notices'
    when 'US-ND/annual' then 'notices'
    when 'US-ND/term' then 'provision'
    when 'US-ND/test_4' then 'assessment'
    when 'US-ND/test_6' then 'assessment'
    when 'US-ND/test_8' then 'assessment'
    when 'US-ND/test_10' then 'assessment'
    when 'US-ND/exception' then 'notices'
    when 'US-OH/start' then 'notices'
    when 'US-OH/move' then 'notices'
    when 'US-OH/withdraw' then 'notices'
    when 'US-OH/annual' then 'notices'
    when 'US-OH/ack' then 'coordination'
    when 'US-WI/annual' then 'notices'
    when 'US-WI/late' then 'notices'
    when 'US-WI/move' then 'notices'
    when 'US-WI/term' then 'provision'
    else 'unclassified' end end as topic
 ), detail as (
  select topic,case when topic='reports' then case region when 'US-NY' then 4 else 1 end
    when topic='hours' then case when (r#>>'{when,grade}')::int<=6 then 900 else 990 end end as amount
  from classified
 )
 select r||jsonb_build_object('topic',topic,'profile',region,
  'status',case when topic='unclassified' then 'review'
   when amount is not null and not full_period and r->>'status'='required' then 'review' else r->>'status' end,
  'reason',case when topic='unclassified' then 'New rule needs classification.'
    when amount is not null and not full_period and r->>'status'='required' then 'Confirm the reporting period and any partial-year arrangements.'
    else r->>'reason' end,
  'quantity',case when full_period and r->>'status'='required' then amount end,
  'unit',case topic when 'reports' then 'reports per full year' when 'hours' then 'instructional hours per full year' end)
 from detail
$$;
create or replace function authority_enrolment_private.harmonise(org uuid,scenario jsonb) returns jsonb
language plpgsql stable set search_path='' as $$
declare facts jsonb:=coalesce(scenario->'facts','{}'::jsonb); p authority_enrolment_private.rule_packs;
 mapped text; local_config jsonb; context_facts jsonb; anchors jsonb; flags jsonb; day_at date;
 result jsonb; entries jsonb:='[]'::jsonb; refs jsonb; profiles jsonb:='[]'::jsonb;
 full_period boolean; matrix jsonb; compare jsonb; alerts jsonb; bench jsonb; regions jsonb;
begin
 if jsonb_typeof(scenario) is distinct from 'object' or octet_length(scenario::text)>2048
  or scenario-array['facts','expiry','fullYear','profiles','registration','departure','school_year','change_date','request','us_year','us_start','us_residence','us_receipt','us_exit','us_term','us_approval']<>'{}'::jsonb
  or not authority_enrolment_private.valid_rule_facts(facts)
  or facts-array['grade','sc_route','continuing','selected','special_school','approved_exemption','nsw_prior','wa_leaver','wa_new_year','nt_request','nt_change','nt_senior','fl_notice','fl_end','nc_request','va_scope','va_probation','wa_transfer','wa_progress','or_standard','or_activity','or_request','mn_scope','mn_low','nh_trigger','wv_notice','wv_low','wv_repeat','us_move','ar_late','hi_change','la_bese','md_local','md_change','ne_late','nd_exception','oh_withdraw','wi_late','ga_test','ma_evaluation','ri_home_test','ri_online','pa_idea','ny_deficiency','ny_probation','attendance_order','sc_withdrawal','welsh_placement','welsh_roll','welsh_aln','ni_on_roll','ni_statement','act_request']<>'{}'::jsonb
  or (facts ? 'grade' and (facts->>'grade')::int not between 1 and 12)
  or (scenario ? 'fullYear' and jsonb_typeof(scenario->'fullYear')<>'boolean')
  or (scenario ? 'expiry' and jsonb_typeof(scenario->'expiry')<>'string')
 then raise invalid_parameter_value;end if;
 compare:=coalesce(scenario->'profiles','[]'::jsonb);
 if jsonb_typeof(compare)<>'array' or jsonb_array_length(compare)>63 or exists(
   select from jsonb_array_elements_text(compare) x where not exists(
    select from authority_enrolment_private.jurisdictions j where j.code=x))
 then raise invalid_parameter_value;end if;
 full_period:=coalesce((scenario->>'fullYear')::boolean,false);
 select jurisdiction into mapped from authority_enrolment_private.legislative_events
  where authority_id=org and operation in ('map','clear') order by seq desc limit 1;
 local_config:=authority_enrolment_private.config_baseline(org,mapped,1);
 for p in select * from authority_enrolment_private.preview_packs
  where revision=1 and profile<>'EXAMPLE' and (now() at time zone zone)::date between valid_from and valid_until order by profile loop
  day_at:=(now() at time zone p.zone)::date;
  select coalesce(jsonb_object_agg(k,v),'{}') into context_facts from jsonb_each(facts) f(k,v)
   where exists(select from jsonb_array_elements(p.rules) r where (r->'when') ? k);
  select coalesce(jsonb_object_agg(k,v),'{}') into anchors from jsonb_each(scenario) f(k,v)
    where (p.profile='US-LA' and k='us_year') or exists(select from jsonb_array_elements(p.rules) r where r#>>'{window,anchor}'=k);
  select coalesce(jsonb_object_agg(k,v),'{}') into flags from jsonb_each(local_config->'settings') f(k,v)
   where p.profile=mapped and exists(select from jsonb_array_elements(p.rules) r where r->>'id'=k and r->>'mode'='local');
  result:=authority_enrolment_private.evaluate_pack(p.profile,p.revision,day_at,
   jsonb_build_object('facts',context_facts,'dates',anchors,'local',flags));
  refs:=authority_enrolment_private.source_context(org,p.profile,p.revision,day_at);
  profiles:=profiles||jsonb_build_array(jsonb_build_object('code',p.profile,'day',day_at,'revision',p.revision,
   'sources',(select jsonb_agg(jsonb_build_object('title',v->>'title','url',v->>'url','state',v->>'review_state',
     'version',v->'version')) from jsonb_array_elements(refs) v)));
  if jsonb_array_length(compare)=0 or compare ? p.profile then
   entries:=entries||(select jsonb_agg(authority_enrolment_private.baseline_rule(p.profile,r,full_period))
    from jsonb_array_elements(result->'items') r);
  end if;
 end loop;
 -- Only matched quantities, never additive. Unknown, out-of-scope and partial year rows cannot win.
 select coalesce(jsonb_agg(x order by x->>'topic',x->>'profile',x->>'id'),'[]') into matrix
 from jsonb_array_elements(entries) x where x->>'status'<>'outside';
 select coalesce(jsonb_agg(jsonb_build_object('topic',topic,'unit',unit,'maximum',peak,'contributors',contributors)
  order by topic),'[]') into bench from (
   select x->>'topic' topic,x->>'unit' unit,max((x->>'quantity')::int) peak,
    jsonb_object_agg(x->>'profile',x->'quantity') contributors
   from jsonb_array_elements(matrix) x where x->>'status'='required' and x->>'quantity' is not null
   group by 1,2) b;
 select coalesce(jsonb_agg(jsonb_build_object('topic',a->>'topic','origin',a->>'profile','destination',b->>'profile',
  'originLabel',a->>'label','destinationLabel',b->>'label','kind',case b->>'mode'
   when 'prohibited' then 'blocked transfer' else 'family choice' end) order by a->>'profile',b->>'profile'),'[]')
 into alerts from jsonb_array_elements(matrix) a cross join jsonb_array_elements(matrix) b
 where a->>'topic'=b->>'topic' and a->>'profile'<>b->>'profile' and a->>'mode'='required'
  and a->>'status' in ('required','in_window','upcoming') and b->>'mode' in ('prohibited','optional');
 select jsonb_agg(jsonb_build_object('code',k->>'jurisdiction','name',k->>'name','topic',k->>'topic',
   'summary',k->>'summary','url',k->>'url','confidence',k->>'confidence','health',k->>'health') order by k->>'name')
 into regions from jsonb_array_elements(authority_enrolment_private.coverage(org)) k;
 return jsonb_build_object('preview',true,'enforceable',false,'profiles',profiles,'regions',regions,
 'local',local_config,'rows',matrix,'alerts',alerts,'benchmarks',case when local_config#>>'{settings,staff.skip_benchmark}'='true'
 then '[]'::jsonb else bench end);
end $$;
create or replace function authority_enrolment_private.family_guidance(eid uuid,expiry date)
returns jsonb language plpgsql stable set search_path='' as $$
declare
 editions jsonb; org uuid; pack authority_enrolment_private.rule_packs; base jsonb; sources jsonb; day_at date;
 flags jsonb; local_options jsonb; variants jsonb:='{}'::jsonb; question text; choices jsonb:='[]'::jsonb;
 choice jsonb; anchors jsonb:='{}'::jsonb; evaluation jsonb; map_no integer;
begin
 select e.authority_id into org from authority_enrolment_private.general_enrolments e where e.id=eid;
 select p.* into pack from authority_enrolment_private.preview_packs p
 where p.profile=(select jurisdiction from authority_enrolment_private.legislative_events
  where authority_id=org and operation in ('map','clear') order by seq desc limit 1)
 and (now() at time zone p.zone)::date between p.valid_from and p.valid_until;
 if not found or pack.revision<>1 or pack.profile='EXAMPLE' then return null;end if;
 base:=authority_enrolment_private.config_baseline(org,pack.profile,pack.revision);
 if base is null then return null;end if;
 map_no:=(base->>'mapping')::int;
 day_at:=(now() at time zone pack.zone)::date;
 sources:=authority_enrolment_private.source_context(org,pack.profile,pack.revision,day_at);
 if not exists(select from jsonb_array_elements(sources) x where x->>'status'='reference') then return null;end if;
 select coalesce(jsonb_object_agg(r->>'id',base->'settings'->(r->>'id')),'{}'),
  coalesce(jsonb_agg(jsonb_build_object('label',r->>'label','enabled',base->'settings'->(r->>'id'))),'[]')
 into flags,local_options from jsonb_array_elements(pack.rules) r where r->>'mode'='local';
 -- Precompute only supported choices. A selection never leaves the browser.
 if pack.profile in ('AU-TAS','AU-QLD','AU-ACT','AU-SA','AU-NT','AU-WA') then
  question:='continuing';choices:='[true,false]';
  if pack.profile in ('AU-TAS','AU-ACT') and expiry is not null then anchors:=jsonb_build_object('expiry',expiry);end if;
 elsif pack.profile='AU-NSW' then question:='nsw_prior';choices:='[true,false]'::jsonb;
 elsif pack.profile='GB-SCT' then question:='sc_withdrawal';choices:='[true,false]';
 elsif pack.profile='GB-WLS' then question:='welsh_roll';choices:='[true,false]';
 elsif pack.profile='GB-NIR' then question:='ni_on_roll';choices:='[true,false]';
 elsif pack.profile='GB-ENG' then question:='special_school';choices:='[true,false]';
 elsif pack.profile='US-RI' then question:='ri_home_test';choices:='[true,false]';
 elsif pack.profile='US-FL' then question:='fl_end';choices:='[true,false]';
 elsif pack.profile='US-NC' then question:='nc_request';choices:='[true,false]';
 elsif pack.profile='US-VA' then question:='va_scope';choices:='[true,false]';
 elsif pack.profile='US-WA' then question:='wa_transfer';choices:='[true,false]';
 elsif pack.profile='US-ME' then question:='continuing';choices:='[true,false]';
 elsif pack.profile='US-MN' then question:='mn_scope';choices:='[true,false]';
 elsif pack.profile='US-NH' then question:='nh_trigger';choices:='[true,false]';
 elsif pack.profile='US-WV' then question:='wv_notice';choices:='[true,false]';
 elsif pack.profile='US-SC' then question:='sc_route';choices:='[1,2,3]';
 elsif pack.profile='US-AR' then question:='us_move';choices:='[true,false]';
 elsif pack.profile='US-DE' then question:='continuing';choices:='[true,false]';
 elsif pack.profile='US-GA' then question:='continuing';choices:='[true,false]';
 elsif pack.profile='US-LA' then question:='la_bese';choices:='[true,false]';
 elsif pack.profile='US-MD' then question:='md_local';choices:='[true,false]';
 elsif pack.profile='US-NE' then question:='ne_late';choices:='[true,false]';
 elsif pack.profile='US-OH' then question:='continuing';choices:='[true,false]';
 elsif pack.profile='US-WI' then question:='wi_late';choices:='[true,false]';
 elsif pack.profile in ('US-NY','US-PA','US-OR','US-CO','US-HI','US-ND') then question:='grade';choices:='[1,2,3,4,5,6,7,8,9,10,11,12]';
 end if;
 editions:=authority_enrolment_private.guidance_editions(org,map_no,pack.profile,pack.revision,day_at,(select (claimed_at at time zone pack.zone)::date from authority_enrolment_private.general_enrolments where id=eid));
 -- For the WV notice route, precompute the grade choices without sending a learner fact.
 for choice in select value from jsonb_array_elements('[null]'::jsonb||choices||
   case when pack.profile='US-WV' then '[1,2,3,4,5,6,7,8,9,10,11,12]'::jsonb else '[]'::jsonb end) loop
  evaluation:=authority_enrolment_private.evaluate_pack(pack.profile,pack.revision,day_at,
   jsonb_build_object('facts',case when choice='null'::jsonb then '{}'::jsonb
    when pack.profile='US-WV' and jsonb_typeof(choice)='number' then jsonb_build_object('wv_notice',true,'grade',choice)
    else jsonb_build_object(question,choice) end,
    'local',flags,'dates',anchors));
  variants:=variants||jsonb_build_object(case when pack.profile='US-WV' and jsonb_typeof(choice)='number'
    then 'true-'||(choice#>>'{}') else coalesce(choice#>>'{}','default') end,(
   select coalesce(jsonb_agg(jsonb_build_object('reuse',case when r->>'status'='required' and r->>'mode'='required'
    and coalesce(r->>'handling','') not in ('private','inspect') then
    case pack.profile||'/'||(r->>'id')
     when 'US-NY/plan' then 'Individual plan context'
     when 'US-NY/quarterly' then 'Quarterly progress'
     when 'US-NY/annual' then 'Annual assessment context'
     when 'AU-ACT/progress' then 'Annual progress'
     when 'AU-ACT/intent' then 'Intent planning context'
     when 'AU-QLD/progress' then 'Annual progress'
     when 'AU-QLD/next_program' then 'Next program planning'
     when 'GB-ENG/suitable' then 'Examples of provision' end end,
    'edition',editions->(r->>'id'),'label',r->>'label','status',r->>'status','basis',r->>'basis','routes',r->'choices',
    'opens',r->'opens','due',r->'due','missing',r->'missing')),'[]')
   from jsonb_array_elements(evaluation->'items') r where r->>'owner'='family' and r->>'status'<>'outside'
   and not (pack.profile='US-WV' and jsonb_typeof(choice)<>'number' and r->'missing' ? 'grade')
   and not (pack.profile='AU-VIC' and r->>'id'='area')
   and not (question is not distinct from 'grade' and choice='null'::jsonb and coalesce((r->'when') ? 'grade',false))));
 end loop;
 return jsonb_build_object('profile',pack.profile,'name',pack.jurisdiction,'zone',pack.zone,'day',day_at,
  'mapping',map_no,'revision',pack.revision,'options',local_options,'question',question,'choices',choices,'variants',variants,
  'sources',(select jsonb_agg(jsonb_build_object('title',x->>'title','url',x->>'url','state',x->>'review_state'))
    from jsonb_array_elements(sources) x where x->>'status'='reference'),
  'check',exists(select from jsonb_array_elements(sources) x where x->>'review_state'<>'checked' or x->>'operation'='flag'),
  'projection',authority_enrolment_private.pathway_projection(eid,map_no,pack.profile,pack.revision,day_at),
  'pending',(select count(*) from (select distinct on(request_no) action from authority_enrolment_private.pathway_events
   where enrolment_id=eid and mapping=map_no and revision=pack.revision order by request_no,seq desc) h
   where h.action in ('request','delegate','recall','appeal')));
end $$;
