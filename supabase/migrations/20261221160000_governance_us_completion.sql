-- 4.8N.3E. Research previews only. Availability dates are local, not commencement dates.
-- No enrolments, authority mappings, task creation or approvals.
create or replace function authority_enrolment_private.valid_rule_facts(f jsonb) returns boolean
language plpgsql immutable set search_path='' as $$
declare k text; v jsonb;
begin
 if jsonb_typeof(f) is distinct from 'object' then return false;end if;
 for k,v in select * from jsonb_each(f) loop
  if k in ('al_route','ca_route','nv_route','sd_route','tn_route','vt_route','dc_route') then
   if jsonb_typeof(v)<>'number' or v::text !~ '^[1-5]$' or
     (k not in ('ca_route','nv_route') and v::int>3) then return false;end if;
  elsif k in ('az_route','ia_route','nj_route') then
   if jsonb_typeof(v)<>'number' or v::text !~ '^[1-5]$' or
      v::int > (case k when 'nj_route' then 3 when 'ia_route' then 4 else 5 end)
    then return false;end if;
  elsif k='sc_route' then
   if jsonb_typeof(v)<>'number' or v::text not in ('1','2','3') then return false;end if;
  elsif k in ('grade','age') then
   if jsonb_typeof(v)<>'number' or v::text !~ '^[0-9]{1,2}$' or v::int>(case when k='grade' then 13 else 25 end) then return false;end if;
  elsif k in ('continuing','selected','special_school','nsw_prior','wa_leaver','wa_new_year','nt_request','nt_change','nt_senior','fl_notice','fl_end','nc_request','va_scope','va_probation','wa_transfer','wa_progress','or_standard','or_activity','or_request','mn_scope','mn_low','nh_trigger','wv_notice','wv_low','wv_repeat','us_move','ar_late','hi_change','la_bese','md_local','md_change','ne_late','nd_exception','oh_withdraw','wi_late','ga_test','ak_independent','in_transfer','in_high','in_request','ia_request','ia_midyear','mi_nonpublic','mo_under16','mo_withdraw','ut_first','wy_esa','ct_withdraw','ct_covered','ks_new','ms_late','mt_request','nm_first','vt_evidence','dc_review','ma_evaluation','ri_home_test','ri_online','pa_idea','ny_deficiency','ny_probation','attendance_order','sc_withdrawal','welsh_placement','welsh_roll','welsh_aln','ni_on_roll','ni_statement','act_request','previous_school','district_service','approved_exemption') then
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
       ('three_months_before','three_months_after','last_february_friday','approval_anniversary','07-15','07-31','08-01','08-15','08-30','09-01','10-01','10-05','10-15') or w->>'start'<>'0' or w->>'end'<>'0'))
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
  -- PA 26-37 section 1 has distinct school-year triggers. Never accept a client-supplied phase.
  if p_profile='US-CT' and ((r->>'id'='contact' and p_day>=date '2027-07-01')
    or (r->>'id' in ('withdraw','clearance') and p_day<date '2027-07-01')
    or (r->>'id'='intent' and p_day<date '2028-07-01')) then
   status:='outside';reason:='Outside the relevant Connecticut school year.';missing:='[]';
  elsif exists(select from jsonb_each(r->'when') where facts ? key and facts->key<>value) then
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
     when '07-15','07-31','08-01','08-15','08-30','09-01','10-01','10-05','10-15' then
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
    if p_profile='US-CT' and r->>'id'='intent' and due<date '2028-07-01' then
     due:=null;status:='review';reason:='Check filing year. Annual provision starts in 2028–29.';
    elsif due is null then status:='review';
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

create temporary table completion_refs (region text primary key,title text,url text,summary text,transition_note text) on commit drop;
insert into completion_refs values
 ('US-AL','Alabama attendance manual and Title 16, Chapter 28','https://www.alabamaachieves.org/wp-content/uploads/2022/02/PS_202224_AmendedAlabamaAttendanceManual2422_V1.0.pdf','Separate private schools, church schools and certificated private tutors.','Check current §§16-28-5 and 16-28-7 and local forms before use.'),
 ('US-CA','California schooling at home','https://www.cde.ca.gov/SP/PS/schoolingathomefaq.asp','Separate school operators from families enrolled through other providers.','Check affidavit timing for newly established schools and July starts.'),
 ('US-CT','Connecticut equivalent instruction and local guidance','https://portal.ct.gov/SDE/homeschooling/homeschooling-in-connecticut','Distinguish recommended records from formal withdrawal requirements.','PA 26-37 §1 changes withdrawal from July 2027 and intent forms from July 2028. Verify implementing forms and exceptions.'),
 ('US-KS','Kansas nonaccredited private schools','https://www.ksde.gov/student-success/learning-alternatives/nonaccredited-private-schools','One school registration and substantially equivalent teaching time.','Check school updates and district transfers separately.'),
 ('US-MS','Mississippi annual home school enrolment','https://mdek12.org/ocsa/home-school/','File with the school attendance officer for each school year.','Use the current August deadline and check transfers directly.'),
 ('US-MT','Montana Code §20-5-109(2)','https://mca.legmt.gov/bills/2025/mca/title_0200/chapter_0050/part_0010/section_0090/0200-0050-0010-0090.html','County notification, attendance, instruction time and organised study.','Use the home school subsection separately from the nonpublic school subsection.'),
 ('US-NV','Nevada NRS 388D.020–.060','https://www.leg.state.nv.us/NRS/NRS-388D.html','District notice, education plan and event-specific refiling.','Check overlapping move and withdrawal events separately.'),
 ('US-NM','New Mexico home school registration','https://web.ped.nm.gov/bureaus/options-for-parents-and-families/home-schooling/','Initial and annual notices, instructor qualifications and record custody.','Verify the current form and retain health records locally.'),
 ('US-SD','South Dakota Codified Laws chapter 13-27','https://sdlegislature.gov/api/Statutes/13-27.html?all=true','Alternative instruction notification and changes in enrolment or district.','Use the current departmental form per child.'),
 ('US-TN','Tennessee home school pathways','https://www.tn.gov/content/dam/tn/education/nonpublic/Frequently_Asked_Questions_Home_School.pdf','Independent reporting and testing differ from umbrella enrolment and online schools.','Confirm provider category and testing arrangements with the district.'),
 ('US-VT','Vermont 16 VSA §166b','https://legislature.vermont.gov/statutes/section/16/003/00166b','Home study notices, instruction, assessment and withdrawal.','Apply business-day deadlines with the Agency calendar. Retain annual assessments.'),
 ('US-DC','District of Columbia home schooling regulations, chapter 52','https://osse.dc.gov/sites/default/files/dc/sites/osse/publication/attachments/DCMR%205200%20Homeschooling.pdf','OSSE notices, qualifications, instruction and portfolio review.','Check current OSSE forms and District holidays before calculating notice dates.');
insert into authority_enrolment_private.legal_sources(jurisdiction,source_id,version,previous_version,title,kind,scope_note,status,url,researched_on,review_due,amendment)
select region,region||'-KB',2,1,title,case when region not in ('US-MT','US-NV','US-SD','US-VT','US-DC') then 'guidance' else 'legislation' end,
 summary,'reference',url,'2026-12-21','2027-03-21',transition_note from completion_refs;
insert into authority_enrolment_private.knowledge_editions
select r.region,2,k.source_id,2,k.topic,r.title,r.summary,r.transition_note,
 null::date,date '2026-12-21',date '2027-03-21'
 from completion_refs r join authority_enrolment_private.knowledge_editions k on k.jurisdiction=r.region and k.edition=1;
insert into authority_enrolment_private.legal_sources(jurisdiction,source_id,version,title,kind,scope_note,status,url,researched_on,review_due) values
 ('US-CA','US-CA-ROUTE-KB',1,'Private School Affidavit filing calendar','guidance','Private School Affidavit filing calendar','reference','https://www.cde.ca.gov/Sp/ps/affidavit.asp','2026-12-21','2027-03-21'),
 ('US-CT','US-CT-ROUTE-KB',1,'Public Act 26-37 on parent-managed learning','legislation','Public Act 26-37 on parent-managed learning','reference','https://www.cga.ct.gov/2026/act/Pa/pdf/2026PA-00037-R00HB-05468-PA.PDF','2026-12-21','2027-03-21'),
 ('US-MT','US-MT-ROUTE-KB',1,'Montana Code §20-1-301 instruction time','legislation','Montana Code §20-1-301 instruction time','reference','https://mca.legmt.gov/bills/mca/title_0200/chapter_0010/part_0030/section_0010/0200-0010-0030-0010.html','2026-12-21','2027-03-21'),
 ('US-SD','US-SD-ROUTE-KB',1,'Alternative instruction notification form','guidance','Alternative instruction notification form','reference','https://doe.sd.gov/oatq/documents/AltInstNotif-Form-26.pdf','2026-12-21','2027-03-21'),
 ('US-TN','US-TN-ROUTE-KB',1,'Independent notice of intent','guidance','Independent notice of intent','reference','https://www.tn.gov/content/dam/tn/education/nonpublic/Intent_to_Home_School_Form_updated.pdf','2026-12-21','2027-03-21'),
 ('US-VT','US-VT-ROUTE-KB',1,'Annual assessment guidance','guidance','Annual assessment guidance','reference','https://education.vermont.gov/schools/end-year-assessment-eoya','2026-12-21','2027-03-21'),
 ('US-DC','US-DC-ROUTE-KB',1,'OSSE local requirements','guidance','OSSE local requirements','reference','https://osse.dc.gov/page/homeschooling-district-local-requirements','2026-12-21','2027-03-21');

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Compulsory age home education','America/Chicago','2026-12-21','2028-12-31',l.title,l.url,$rules$[
 {"id": "access", "module": "records", "label": "Restrict access to authorised records", "basis": "MyLearna platform policy", "owner": "platform", "mode": "safeguard"},
 {"id": "private", "module": "registration", "label": "Confirm the home-based private school operator", "basis": "Verify the school arrangement and identify the principal teacher responsible for enrolment reporting under §16-28-7. Check the local superintendent’s forms.", "owner": "family", "mode": "required", "when": {"al_route": 1}},
 {"id": "church", "module": "reporting", "label": "Return the church school enrolment and attendance form", "basis": "Obtain the church administrator’s countersignature and return the form to the local public superintendent. Authorise the church school to notify that office when attendance ceases.", "owner": "family", "mode": "required", "when": {"al_route": 2}, "handling": "submit"},
 {"id": "church_report", "module": "conditions", "label": "Apply the principal teacher’s weekly reporting rule to the church route", "basis": "Use the separate church school procedure under §16-28-7.", "owner": "authority", "mode": "prohibited", "when": {"al_route": 2}},
 {"id": "tutor", "module": "eligibility", "label": "Confirm tutor certification and pre-instruction filing", "basis": "Check state certification and the tutor’s required statement to the county or city superintendent before starting. Confirm provider records under §16-28-5.", "owner": "family", "mode": "required", "when": {"al_route": 3}},
 {"id": "term", "module": "attendance", "label": "Check the private tutor schedule and daily register", "basis": "The tutor teaches public school subjects in English at least three hours per day between 8 am and 4 pm on 140 days per calendar year. Verify the daily hours and attendance register.", "owner": "family", "mode": "required", "when": {"al_route": 3}},
 {"id": "report_1", "module": "reporting", "label": "Verify provider enrolment and absence reports", "basis": "Check the principal teacher or tutor report at the end of the fifth day from public school opening and at least weekly updates for new enrolments and qualifying absences. Confirm who holds this role.", "owner": "officer", "mode": "required", "when": {"al_route": 1}},
 {"id": "report_3", "module": "reporting", "label": "Verify provider enrolment and absence reports", "basis": "Check the principal teacher or tutor report at the end of the fifth day from public school opening and at least weekly updates for new enrolments and qualifying absences. Confirm who holds this role.", "owner": "officer", "mode": "required", "when": {"al_route": 3}}
]$rules$::jsonb
from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
where j.code='US-AL' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Compulsory age home education','America/Los_Angeles','2026-12-21','2028-12-31',l.title,l.url,$rules$[
 {"id": "access", "module": "records", "label": "Restrict access to authorised records", "basis": "MyLearna platform policy", "owner": "platform", "mode": "safeguard"},
 {"id": "annual", "module": "reporting", "label": "File the annual Private School Affidavit from 1 to 15 October", "basis": "The operator files with CDE under EC §33190. The online system is available from August through June. Check whether an early filing already covers this year.", "owner": "family", "mode": "required", "window": {"anchor": "us_year", "start": 0, "end": 0, "calculation": "10-15"}, "when": {"ca_route": 1}, "handling": "submit"},
 {"id": "initial", "module": "reporting", "label": "File when establishing a new private school", "basis": "Use the CDE filing process when opening outside the ordinary period. For a July opening, wait until the filing system opens in August.", "owner": "family", "mode": "required", "when": {"ca_route": 2}, "handling": "submit"},
 {"id": "course_1", "module": "curriculum", "label": "Provide full-time private education in English", "basis": "Use capable instructors and cover the branches required for the equivalent public school level under EC §48222.", "owner": "family", "mode": "required", "when": {"ca_route": 1}},
 {"id": "records_1", "module": "records", "label": "Maintain school records and an attendance register", "basis": "Record absences of at least half a day. Retain the course list, faculty qualifications and affidavit copy for proper verification.", "owner": "family", "mode": "required", "when": {"ca_route": 1}, "handling": "private"},
 {"id": "course_2", "module": "curriculum", "label": "Provide full-time private education in English", "basis": "Use capable instructors and cover the branches required for the equivalent public school level under EC §48222.", "owner": "family", "mode": "required", "when": {"ca_route": 2}},
 {"id": "records_2", "module": "records", "label": "Maintain school records and an attendance register", "basis": "Record absences of at least half a day. Retain the course list, faculty qualifications and affidavit copy for proper verification.", "owner": "family", "mode": "required", "when": {"ca_route": 2}, "handling": "private"},
 {"id": "program", "module": "registration", "label": "Confirm enrolment and the school operator’s filing", "basis": "Check who runs the private school and maintains the pupil record. Confirm actual enrolment before assuming the provider handles the affidavit.", "owner": "family", "mode": "required", "when": {"ca_route": 3}},
 {"id": "public", "module": "program", "label": "Check the public independent study agreement", "basis": "The public school manages enrolment and participation. Use its agreement for attendance and work submissions.", "owner": "officer", "mode": "required", "when": {"ca_route": 4}},
 {"id": "tutor", "module": "eligibility", "label": "Check private tutor eligibility under EC §48224", "basis": "Check the grade-specific California credential. Provide public school subjects in English for at least three hours between 8 am and 4 pm on 175 days each calendar year.", "owner": "family", "mode": "required", "when": {"ca_route": 5}},
 {"id": "public_filing", "module": "conditions", "label": "Require a family affidavit solely for public independent study", "basis": "The private school operator filing applies to a different pathway.", "owner": "authority", "mode": "prohibited", "when": {"ca_route": 4}}
]$rules$::jsonb
from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
where j.code='US-CA' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Compulsory age home education','America/New_York','2026-12-21','2028-12-31',l.title,l.url,$rules$[
 {"id": "access", "module": "records", "label": "Restrict access to authorised records", "basis": "MyLearna platform policy", "owner": "platform", "mode": "safeguard"},
 {"id": "subjects", "module": "curriculum", "label": "Provide equivalent instruction under §10-184", "basis": "Cover reading, writing, spelling, English grammar, geography, arithmetic, US history and citizenship including local, state and federal government. Confirm the additional studies required for equivalence.", "owner": "family", "mode": "required"},
 {"id": "contact", "module": "records", "label": "Contact the district about its notice procedure", "basis": "Check local withdrawal steps directly. The state guidance requests contact. Do not apply the later annual intent form to this school year.", "owner": "family", "mode": "optional"},
 {"id": "portfolio", "module": "records", "label": "Keep examples and attendance for your own records", "basis": "The department recommends documentation. Check applicable local procedures separately.", "owner": "family", "mode": "optional", "handling": "private"},
 {"id": "withdraw", "module": "reporting", "label": "Appear at the district office and sign the withdrawal form", "basis": "For a public school transition from July 2027 under PA 26-37, wait for district confirmation that withdrawal is effective. Confirm any exceptions and applicable review process.", "owner": "family", "mode": "required", "when": {"ct_withdraw": true}, "handling": "submit"},
 {"id": "clearance", "module": "safeguarding", "label": "Follow the statutory district review before confirming withdrawal", "basis": "Refer the official checks and decision to the superintendent or designee. Keep sensitive records outside this preview. No automatic clearance or denial.", "owner": "authority", "mode": "required", "when": {"ct_withdraw": true}},
 {"id": "intent", "module": "reporting", "label": "Submit the applicable annual intent form by 1 October", "basis": "From the 2028–29 school year, check age, prior forms and statutory exceptions under §10-184(c) before filing with the resident district. Verify updated filings for later changes.", "owner": "family", "mode": "required", "window": {"anchor": "us_year", "start": 0, "end": 0, "calculation": "10-01"}, "when": {"ct_covered": true}, "handling": "submit"}
]$rules$::jsonb
from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
where j.code='US-CT' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Compulsory age home education','America/Chicago','2026-12-21','2028-12-31',l.title,l.url,$rules$[
 {"id": "access", "module": "records", "label": "Restrict access to authorised records", "basis": "MyLearna platform policy", "owner": "platform", "mode": "safeguard"},
 {"id": "school", "module": "reporting", "label": "Register the nonaccredited private school once", "basis": "Register the school name, address and records custodian with the State Board. Keep a copy and coordinate withdrawal with the former school.", "owner": "family", "mode": "required", "when": {"ks_new": true}, "handling": "submit"},
 {"id": "annual", "module": "conditions", "label": "Request fresh school registration each year", "basis": "Update changes or mark a closed school inactive. Registration concerns the school.", "owner": "authority", "mode": "prohibited", "when": {"ks_new": false}},
 {"id": "term", "module": "attendance", "label": "Provide substantially equivalent instructional time", "basis": "KSDE uses 186 six-hour days or 1,116 hours for grades 1–11 as the public school comparison. Check the applicable grade and equivalent provision separately.", "owner": "family", "mode": "required"},
 {"id": "teacher", "module": "eligibility", "label": "Provide competent instructors", "basis": "State teacher licensure is not a general condition for this route. Plan classes and check learning regularly.", "owner": "family", "mode": "required"},
 {"id": "copy", "module": "records", "label": "Keep a copy of the registration and learning records", "basis": "Use these for transfers and verification as needed.", "owner": "family", "mode": "optional", "handling": "private"}
]$rules$::jsonb
from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
where j.code='US-KS' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Compulsory age home education','America/Chicago','2026-12-21','2028-12-31',l.title,l.url,$rules$[
 {"id": "access", "module": "records", "label": "Restrict access to authorised records", "basis": "MyLearna platform policy", "owner": "platform", "mode": "safeguard"},
 {"id": "annual", "module": "reporting", "label": "Complete annual home school enrolment by 15 August", "basis": "Use the local School Attendance Officer for each compulsory-age child each year. Wait until the current school year ends before filing for the next one.", "owner": "family", "mode": "required", "window": {"anchor": "us_year", "start": 0, "end": 0, "calculation": "08-15"}, "when": {"ms_late": false}, "handling": "submit"},
 {"id": "transfer", "module": "reporting", "label": "Contact the School Attendance Officer about the transfer", "basis": "Coordinate the transfer and complete the current enrolment form promptly. Confirm applicable dates instead of backdating the annual deadline.", "owner": "family", "mode": "required", "when": {"ms_late": true}, "handling": "submit"},
 {"id": "copy", "module": "records", "label": "Retain a copy of the annual form", "basis": "Keep the completed form for future queries.", "owner": "family", "mode": "optional", "handling": "private"},
 {"id": "program", "module": "program", "label": "Provide a legitimate home instruction program", "basis": "Confirm compulsory age and actual home instruction with the local attendance office as needed.", "owner": "family", "mode": "required"}
]$rules$::jsonb
from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
where j.code='US-MS' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Compulsory age home education','America/Denver','2026-12-21','2028-12-31',l.title,l.url,$rules$[
 {"id": "access", "module": "records", "label": "Restrict access to authorised records", "basis": "MyLearna platform policy", "owner": "platform", "mode": "safeguard"},
 {"id": "county", "module": "reporting", "label": "Notify the county superintendent each school fiscal year", "basis": "Notify the county where the home school is located of the pupil’s attendance under §20-5-109(2).", "owner": "family", "mode": "required", "handling": "submit"},
 {"id": "attendance", "module": "records", "label": "Keep attendance records", "basis": "Maintain them privately and make them available to the county superintendent on request.", "owner": "family", "mode": "required", "handling": "private"},
 {"id": "inspection", "module": "records", "label": "Make attendance records available on request", "basis": "Confirm the requesting county superintendent and scope. Use the official channel.", "owner": "family", "mode": "required", "when": {"mt_request": true}, "handling": "inspect"},
 {"id": "term", "module": "attendance", "label": "Meet the applicable aggregate hours", "basis": "Check §§20-1-301 and 302. Grades 1–3 normally use 720 hours and 4–12 use 1,080. Confirm kindergarten, graduating senior, proficiency and other exceptions before applying a target.", "owner": "family", "mode": "required"},
 {"id": "subjects", "module": "curriculum", "label": "Provide an organised course of study", "basis": "Include basic public school program subjects under §20-7-111.", "owner": "family", "mode": "required"},
 {"id": "health", "module": "conditions", "label": "Import the separate nonpublic immunisation log duty solely from subsection (1)", "basis": "Apply the home school provisions of subsection (2). Check any independent health obligations separately.", "owner": "authority", "mode": "prohibited"}
]$rules$::jsonb
from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
where j.code='US-MT' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Compulsory age home education','America/Los_Angeles','2026-12-21','2028-12-31',l.title,l.url,$rules$[
 {"id": "access", "module": "records", "label": "Restrict access to authorised records", "basis": "MyLearna platform policy", "owner": "platform", "mode": "safeguard"},
 {"id": "notice_1", "module": "reporting", "label": "File notice before home instruction begins", "basis": "File with the resident district superintendent under NRS 388D.020. Check all applicable events. The displayed outer date does not permit starting without notice.", "owner": "family", "mode": "required", "when": {"nv_route": 1}, "handling": "submit"},
 {"id": "notice_2", "module": "reporting", "label": "File before starting and within 10 days of public school withdrawal", "basis": "File with the resident district superintendent under NRS 388D.020. Check all applicable events. The displayed outer date does not permit starting without notice.", "owner": "family", "mode": "required", "window": {"anchor": "us_exit", "start": 0, "end": 10}, "when": {"nv_route": 2}, "handling": "submit"},
 {"id": "notice_3", "module": "reporting", "label": "File before starting and within 30 days of establishing Nevada residency", "basis": "File with the resident district superintendent under NRS 388D.020. Check all applicable events. The displayed outer date does not permit starting without notice.", "owner": "family", "mode": "required", "window": {"anchor": "us_residence", "start": 0, "end": 30}, "when": {"nv_route": 3}, "handling": "submit"},
 {"id": "notice_4", "module": "reporting", "label": "Refile within 30 days of a parent or child name or address change", "basis": "File with the resident district superintendent under NRS 388D.020. Check all applicable events. The displayed outer date does not permit starting without notice.", "owner": "family", "mode": "required", "window": {"anchor": "change_date", "start": 0, "end": 30}, "when": {"nv_route": 4}, "handling": "submit"},
 {"id": "subjects", "module": "curriculum", "label": "Prepare an age- and skill-appropriate education plan", "basis": "Include English language arts, mathematics, science and social studies including history, geography, economics and government. Attach the plan to the notice. Subjects need not all be taught every year.", "owner": "family", "mode": "required"},
 {"id": "renew", "module": "conditions", "label": "Impose annual refiling without a change", "basis": "Review the name and address triggers separately.", "owner": "authority", "mode": "prohibited", "when": {"nv_route": 5}},
 {"id": "receipt", "module": "correspondence", "label": "Acknowledge the complete notice in writing", "basis": "The district provides evidence of receipt. Preserve parental curriculum choice.", "owner": "authority", "mode": "required"}
]$rules$::jsonb
from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
where j.code='US-NV' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Compulsory age home education','America/Denver','2026-12-21','2028-12-31',l.title,l.url,$rules$[
 {"id": "access", "module": "records", "label": "Restrict access to authorised records", "basis": "MyLearna platform policy", "owner": "platform", "mode": "safeguard"},
 {"id": "initial", "module": "reporting", "label": "Notify NMPED within 30 days of establishing the home school", "basis": "Use the registration form or online registry. Use the establishment date for this calculation.", "owner": "family", "mode": "required", "window": {"anchor": "us_start", "start": 0, "end": 30}, "when": {"nm_first": true}, "handling": "submit"},
 {"id": "annual", "module": "reporting", "label": "Renew by 1 August in each subsequent year", "basis": "Send the annual notification to NMPED for continued operation.", "owner": "family", "mode": "required", "window": {"anchor": "us_year", "start": 0, "end": 0, "calculation": "08-01"}, "when": {"nm_first": false}, "handling": "submit"},
 {"id": "teacher", "module": "eligibility", "label": "Verify the instructor’s education", "basis": "Ensure the person providing instruction holds a high school diploma or equivalent.", "owner": "family", "mode": "required"},
 {"id": "health", "module": "records", "label": "Keep immunisation records or the waiver", "basis": "Retain the appropriate documentation privately. Do not upload health information to this preview.", "owner": "family", "mode": "required", "handling": "private"},
 {"id": "subjects", "module": "curriculum", "label": "Provide the basic academic program", "basis": "Include reading, language arts, mathematics, social studies and science. Verify compulsory attendance and the school calendar.", "owner": "family", "mode": "required"},
 {"id": "portfolio", "module": "records", "label": "Keep learning examples if useful", "basis": "A private portfolio can support future transfers.", "owner": "family", "mode": "optional", "handling": "private"}
]$rules$::jsonb
from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
where j.code='US-NM' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Compulsory age home education','America/Chicago','2026-12-21','2028-12-31',l.title,l.url,$rules$[
 {"id": "access", "module": "records", "label": "Restrict access to authorised records", "basis": "MyLearna platform policy", "owner": "platform", "mode": "safeguard"},
 {"id": "initial", "module": "reporting", "label": "File within 30 days of first starting alternative instruction at school age", "basis": "Use a separate notification for each student with the department or local district. Verify current form requirements.", "owner": "family", "mode": "required", "window": {"anchor": "us_start", "start": 0, "end": 30}, "when": {"sd_route": 1}, "handling": "submit"},
 {"id": "renew", "module": "conditions", "label": "Require annual refiling solely because the year changed", "basis": "Confirm that no school enrolment or district change has intervened.", "owner": "authority", "mode": "prohibited", "when": {"sd_route": 2}},
 {"id": "transition", "module": "reporting", "label": "Update notification for a school enrolment or district transition", "basis": "Confirm the transition and applicable resubmission with the department or district under §13-27-3.", "owner": "family", "mode": "required", "when": {"sd_route": 3}, "handling": "submit"},
 {"id": "subjects", "module": "curriculum", "label": "Provide alternative instruction in basic skills", "basis": "Include language arts and mathematics. Confirm continued eligibility and the current statutory form.", "owner": "family", "mode": "required"},
 {"id": "receipt", "module": "correspondence", "label": "Provide signed or stamped evidence of notification", "basis": "Return proof to the person filing the notice.", "owner": "authority", "mode": "required"}
]$rules$::jsonb
from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
where j.code='US-SD' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Compulsory age home education','America/Chicago','2026-12-21','2028-12-31',l.title,l.url,$rules$[
 {"id": "access", "module": "records", "label": "Restrict access to authorised records", "basis": "MyLearna platform policy", "owner": "platform", "mode": "safeguard"},
 {"id": "intent", "module": "reporting", "label": "Submit independent notice to the resident district each year", "basis": "Provide notice before starting, then before each subsequent school year. Include parent-teacher diploma or equivalency evidence and check health documentation or exemptions.", "owner": "family", "mode": "required", "when": {"tn_route": 1}, "handling": "submit"},
 {"id": "term", "module": "attendance", "label": "Provide at least four hours per day for 180 days", "basis": "Check each instructional day separately. Keep daily attendance available for inspection.", "owner": "family", "mode": "required", "when": {"tn_route": 1}},
 {"id": "attendance", "module": "reporting", "label": "Submit attendance at the end of the school year", "basis": "Report independent attendance to the local director of schools or designee.", "owner": "family", "mode": "required", "when": {"tn_route": 1}, "handling": "submit"},
 {"id": "test_5", "module": "evaluation", "label": "Arrange independent grade 5 testing", "basis": "Confirm district arrangements or a qualifying nationally normed test with an unrelated proctor. Verify results reporting with the coordinator.", "owner": "family", "mode": "required", "when": {"tn_route": 1, "grade": 5}, "choices": ["District assessment", "Eligible nationally normed test"]},
 {"id": "test_7", "module": "evaluation", "label": "Arrange independent grade 7 testing", "basis": "Confirm district arrangements or a qualifying nationally normed test with an unrelated proctor. Verify results reporting with the coordinator.", "owner": "family", "mode": "required", "when": {"tn_route": 1, "grade": 7}, "choices": ["District assessment", "Eligible nationally normed test"]},
 {"id": "test_9", "module": "evaluation", "label": "Arrange independent grade 9 testing", "basis": "Confirm district arrangements or a qualifying nationally normed test with an unrelated proctor. Verify results reporting with the coordinator.", "owner": "family", "mode": "required", "when": {"tn_route": 1, "grade": 9}, "choices": ["District assessment", "Eligible nationally normed test"]},
 {"id": "umbrella", "module": "registration", "label": "Confirm supervision and reporting with the church-related school", "basis": "Follow the umbrella school’s requirements and verify that it manages enrolment and attendance reports.", "owner": "family", "mode": "required", "when": {"tn_route": 2}},
 {"id": "duplicate", "module": "conditions", "label": "Automatically impose the independent attendance return on umbrella families", "basis": "Check the provider category and school reporting channel first.", "owner": "authority", "mode": "prohibited", "when": {"tn_route": 2}},
 {"id": "online", "module": "eligibility", "label": "Verify the accredited online school and enrolment", "basis": "Confirm a qualifying school placement. Buying online curriculum alone does not establish school enrolment.", "owner": "family", "mode": "required", "when": {"tn_route": 3}}
]$rules$::jsonb
from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
where j.code='US-TN' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Compulsory age home education','America/New_York','2026-12-21','2028-12-31',l.title,l.url,$rules$[
 {"id": "access", "module": "records", "label": "Restrict access to authorised records", "basis": "MyLearna platform policy", "owner": "platform", "mode": "safeguard"},
 {"id": "initial", "module": "reporting", "label": "Send the complete home study notice at least 10 business days before starting", "basis": "Use the Agency form. Include assessment and instructional attestations. Obtain required custodial signatures or attest to sole decision-making authority. Verify dates against the Agency calendar.", "owner": "family", "mode": "required", "when": {"vt_route": 1}, "handling": "submit"},
 {"id": "renew", "module": "reporting", "label": "Notify the Secretary at least 10 business days before each subsequent start", "basis": "Use the Agency annual notice form. Confirm business days with the Agency.", "owner": "family", "mode": "required", "when": {"vt_route": 2}, "handling": "submit"},
 {"id": "withdraw", "module": "reporting", "label": "Notify the Secretary in writing within 10 business days of withdrawal", "basis": "Calculate from the date home study ends using the Agency calendar.", "owner": "family", "mode": "required", "when": {"vt_route": 3}, "handling": "submit"},
 {"id": "evidence", "module": "reporting", "label": "Provide independent professional evidence for a new entrant when applicable", "basis": "Where there is no prior Vermont public school or home study enrolment, follow the official disability evidence process. Keep documents out of this preview.", "owner": "family", "mode": "required", "when": {"vt_route": 1, "vt_evidence": true}, "handling": "submit"},
 {"id": "time_1", "module": "attendance", "label": "Provide the equivalent of at least 175 days each year", "basis": "Use the minimum course under §906, checking the subject list for under 13 or age 13 and above. Attest to adaptations for documented disabilities.", "owner": "family", "mode": "required", "when": {"vt_route": 1}},
 {"id": "assessment_1", "module": "evaluation", "label": "Assess progress at year end and keep the record", "basis": "Retain evidence privately. Review permitted assessment methods under 16 VSA §166b.", "owner": "family", "mode": "required", "when": {"vt_route": 1}, "handling": "private", "choices": ["Standardised assessment", "Vermont licensed teacher assessment", "Parent report and portfolio"]},
 {"id": "time_2", "module": "attendance", "label": "Provide the equivalent of at least 175 days each year", "basis": "Use the minimum course under §906, checking the subject list for under 13 or age 13 and above. Attest to adaptations for documented disabilities.", "owner": "family", "mode": "required", "when": {"vt_route": 2}},
 {"id": "assessment_2", "module": "evaluation", "label": "Assess progress at year end and keep the record", "basis": "Retain evidence privately. Review permitted assessment methods under 16 VSA §166b.", "owner": "family", "mode": "required", "when": {"vt_route": 2}, "handling": "private", "choices": ["Standardised assessment", "Vermont licensed teacher assessment", "Parent report and portfolio"]},
 {"id": "upload", "module": "conditions", "label": "Require routine submission of annual assessment results", "basis": "The family completes and retains the assessment. The Agency does not routinely collect it.", "owner": "authority", "mode": "prohibited"},
 {"id": "receipt", "module": "correspondence", "label": "Send written acknowledgement within 10 business days of a complete notice", "basis": "The Secretary or designee issues enrolment verification.", "owner": "authority", "mode": "required"}
]$rules$::jsonb
from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
where j.code='US-VT' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Compulsory age home education','America/New_York','2026-12-21','2028-12-31',l.title,l.url,$rules$[
 {"id": "access", "module": "records", "label": "Restrict access to authorised records", "basis": "MyLearna platform policy", "owner": "platform", "mode": "safeguard"},
 {"id": "start", "module": "reporting", "label": "Notify OSSE at least 15 business days before starting", "basis": "Exclude weekends and District holidays. Coordinate any public school withdrawal with the current school and confirm the transition date.", "owner": "family", "mode": "required", "when": {"dc_route": 1}, "handling": "submit"},
 {"id": "annual", "module": "reporting", "label": "Notify OSSE by 15 August each continuing year", "basis": "Identify each child continuing to receive home instruction.", "owner": "family", "mode": "required", "window": {"anchor": "us_year", "start": 0, "end": 0, "calculation": "08-15"}, "when": {"dc_route": 2}, "handling": "submit"},
 {"id": "stop", "module": "reporting", "label": "Notify OSSE in writing at least 15 business days before stopping", "basis": "Exclude Saturdays, Sundays and District holidays. Confirm the next education placement.", "owner": "family", "mode": "required", "when": {"dc_route": 3}, "handling": "submit"},
 {"id": "teacher_1", "module": "eligibility", "label": "Confirm the parent or guardian qualification or waiver", "basis": "Use a high school diploma or equivalent, or petition OSSE for a waiver. Verify any decision before relying on it.", "owner": "family", "mode": "required", "when": {"dc_route": 1}},
 {"id": "program_1", "module": "curriculum", "label": "Provide regular, thorough instruction of sufficient duration", "basis": "Cover language arts, mathematics, science, social studies, art, music, health and physical education.", "owner": "family", "mode": "required", "when": {"dc_route": 1}},
 {"id": "teacher_2", "module": "eligibility", "label": "Confirm the parent or guardian qualification or waiver", "basis": "Use a high school diploma or equivalent, or petition OSSE for a waiver. Verify any decision before relying on it.", "owner": "family", "mode": "required", "when": {"dc_route": 2}},
 {"id": "program_2", "module": "curriculum", "label": "Provide regular, thorough instruction of sufficient duration", "basis": "Cover language arts, mathematics, science, social studies, art, music, health and physical education.", "owner": "family", "mode": "required", "when": {"dc_route": 2}},
 {"id": "portfolio", "module": "records", "label": "Keep each learner’s portfolio for at least one year after the instructional year", "basis": "Retain representative work and assessments. Use the official review process for a valid request.", "owner": "family", "mode": "required", "handling": "private"},
 {"id": "review", "module": "portfolio", "label": "Make the portfolio available for an authorised review", "basis": "Check written OSSE notice at least 30 days before review. Confirm the scope and arrangements privately.", "owner": "family", "mode": "required", "when": {"dc_review": true}, "handling": "inspect"},
 {"id": "upload", "module": "conditions", "label": "Require routine portfolio uploads without a review request", "basis": "Keep portfolio custody separate from notice filing.", "owner": "authority", "mode": "prohibited"}
]$rules$::jsonb
from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
where j.code='US-DC' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.framework_sources
select jurisdiction,1,source_id,version from authority_enrolment_private.legal_sources
where jurisdiction in (select region from completion_refs) and
 ((source_id=jurisdiction||'-KB' and version=2) or (source_id=jurisdiction||'-ROUTE-KB' and version=1));
do $$begin
 if (select count(*) from authority_enrolment_private.preview_packs where profile in (select region from completion_refs))<>12
 then raise exception 'Missing US completion profiles';end if;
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
    when 'US-AK/parent' then 'entry'
    when 'US-AK/district' then 'entry'
    when 'US-AK/samples' then 'records'
    when 'US-AK/other' then 'review'
    when 'US-AZ/affidavit' then 'notices'
    when 'US-AZ/identity' then 'notices'
    when 'US-AZ/subjects_1' then 'curriculum'
    when 'US-AZ/subjects_2' then 'curriculum'
    when 'US-AZ/renew' then 'notices'
    when 'US-AZ/end' then 'notices'
    when 'US-AZ/defer' then 'notices'
    when 'US-AZ/esa' then 'review'
    when 'US-AZ/esa_filing' then 'notices'
    when 'US-ID/subjects' then 'curriculum'
    when 'US-ID/register' then 'entry'
    when 'US-ID/text' then 'curriculum'
    when 'US-ID/plan' then 'planning'
    when 'US-IL/subjects' then 'curriculum'
    when 'US-IL/notice' then 'notices'
    when 'US-IL/permit' then 'entry'
    when 'US-IL/time' then 'provision'
    when 'US-IN/term' then 'provision'
    when 'US-IN/subjects' then 'curriculum'
    when 'US-IN/attendance' then 'records'
    when 'US-IN/request' then 'notices'
    when 'US-IN/transfer' then 'notices'
    when 'US-IN/high' then 'notices'
    when 'US-IN/registration' then 'entry'
    when 'US-IN/number' then 'entry'
    when 'US-IA/subjects' then 'curriculum'
    when 'US-IA/request' then 'notices'
    when 'US-IA/ipi_form' then 'notices'
    when 'US-IA/term_2' then 'provision'
    when 'US-IA/term_3' then 'provision'
    when 'US-IA/term_4' then 'provision'
    when 'US-IA/supervision' then 'planning'
    when 'US-IA/form_2' then 'notices'
    when 'US-IA/move_2' then 'notices'
    when 'US-IA/form_4' then 'notices'
    when 'US-IA/move_4' then 'notices'
    when 'US-IA/opt_out' then 'notices'
    when 'US-IA/evaluation' then 'assessment'
    when 'US-IA/results' then 'notices'
    when 'US-MI/subjects' then 'curriculum'
    when 'US-MI/report' then 'reports'
    when 'US-MI/nonpublic' then 'notices'
    when 'US-MI/services' then 'review'
    when 'US-MO/route' then 'entry'
    when 'US-MO/term' then 'provision'
    when 'US-MO/evidence' then 'records'
    when 'US-MO/older' then 'provision'
    when 'US-MO/release' then 'withdrawal'
    when 'US-NJ/subjects' then 'curriculum'
    when 'US-NJ/inform' then 'notices'
    when 'US-NJ/denied' then 'notices'
    when 'US-NJ/transfer' then 'notices'
    when 'US-NJ/approve' then 'curriculum'
    when 'US-OK/subjects' then 'curriculum'
    when 'US-OK/contact' then 'notices'
    when 'US-OK/schedule' then 'planning'
    when 'US-OK/licence' then 'entry'
    when 'US-OK/curriculum' then 'curriculum'
    when 'US-UT/notice' then 'notices'
    when 'US-UT/receipt' then 'coordination'
    when 'US-UT/renew' then 'notices'
    when 'US-UT/logs' then 'records'
    when 'US-UT/time' then 'provision'
    when 'US-UT/affidavit' then 'entry'
    when 'US-WY/subjects' then 'curriculum'
    when 'US-WY/submission' then 'curriculum'
    when 'US-WY/esa' then 'review'
    when 'US-WY/samples' then 'records'
    when 'US-AL/private' then 'entry'
    when 'US-AL/church' then 'notices'
    when 'US-AL/church_report' then 'reports'
    when 'US-AL/tutor' then 'entry'
    when 'US-AL/term' then 'provision'
    when 'US-AL/report_1' then 'reports'
    when 'US-AL/report_3' then 'reports'
    when 'US-CA/annual' then 'notices'
    when 'US-CA/initial' then 'notices'
    when 'US-CA/course_1' then 'curriculum'
    when 'US-CA/records_1' then 'records'
    when 'US-CA/course_2' then 'curriculum'
    when 'US-CA/records_2' then 'records'
    when 'US-CA/program' then 'entry'
    when 'US-CA/public' then 'review'
    when 'US-CA/tutor' then 'entry'
    when 'US-CA/public_filing' then 'entry'
    when 'US-CT/subjects' then 'curriculum'
    when 'US-CT/contact' then 'notices'
    when 'US-CT/portfolio' then 'records'
    when 'US-CT/withdraw' then 'notices'
    when 'US-CT/clearance' then 'review'
    when 'US-CT/intent' then 'notices'
    when 'US-KS/school' then 'notices'
    when 'US-KS/annual' then 'notices'
    when 'US-KS/term' then 'provision'
    when 'US-KS/teacher' then 'entry'
    when 'US-KS/copy' then 'records'
    when 'US-MS/annual' then 'notices'
    when 'US-MS/transfer' then 'notices'
    when 'US-MS/copy' then 'records'
    when 'US-MS/program' then 'planning'
    when 'US-MT/county' then 'notices'
    when 'US-MT/attendance' then 'records'
    when 'US-MT/inspection' then 'records'
    when 'US-MT/term' then 'provision'
    when 'US-MT/subjects' then 'curriculum'
    when 'US-MT/health' then 'records'
    when 'US-NV/notice_1' then 'notices'
    when 'US-NV/notice_2' then 'notices'
    when 'US-NV/notice_3' then 'notices'
    when 'US-NV/notice_4' then 'notices'
    when 'US-NV/subjects' then 'curriculum'
    when 'US-NV/renew' then 'notices'
    when 'US-NV/receipt' then 'coordination'
    when 'US-NM/initial' then 'notices'
    when 'US-NM/annual' then 'notices'
    when 'US-NM/teacher' then 'entry'
    when 'US-NM/health' then 'records'
    when 'US-NM/subjects' then 'curriculum'
    when 'US-NM/portfolio' then 'records'
    when 'US-SD/initial' then 'notices'
    when 'US-SD/renew' then 'notices'
    when 'US-SD/transition' then 'notices'
    when 'US-SD/subjects' then 'curriculum'
    when 'US-SD/receipt' then 'coordination'
    when 'US-TN/intent' then 'notices'
    when 'US-TN/term' then 'provision'
    when 'US-TN/attendance' then 'notices'
    when 'US-TN/test_5' then 'assessment'
    when 'US-TN/test_7' then 'assessment'
    when 'US-TN/test_9' then 'assessment'
    when 'US-TN/umbrella' then 'entry'
    when 'US-TN/duplicate' then 'reports'
    when 'US-TN/online' then 'review'
    when 'US-VT/initial' then 'notices'
    when 'US-VT/renew' then 'notices'
    when 'US-VT/withdraw' then 'notices'
    when 'US-VT/evidence' then 'notices'
    when 'US-VT/time_1' then 'provision'
    when 'US-VT/assessment_1' then 'assessment'
    when 'US-VT/time_2' then 'provision'
    when 'US-VT/assessment_2' then 'assessment'
    when 'US-VT/upload' then 'reports'
    when 'US-VT/receipt' then 'coordination'
    when 'US-DC/start' then 'notices'
    when 'US-DC/annual' then 'notices'
    when 'US-DC/stop' then 'notices'
    when 'US-DC/teacher_1' then 'entry'
    when 'US-DC/program_1' then 'curriculum'
    when 'US-DC/teacher_2' then 'entry'
    when 'US-DC/program_2' then 'curriculum'
    when 'US-DC/portfolio' then 'records'
    when 'US-DC/review' then 'records'
    when 'US-DC/upload' then 'records'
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
 if jsonb_typeof(scenario) is distinct from 'object' or octet_length(scenario::text)>8192
  or scenario-array['facts','expiry','fullYear','profiles','registration','departure','school_year','change_date','request','us_year','us_start','us_residence','us_receipt','us_exit','us_term','us_approval']<>'{}'::jsonb
  or not authority_enrolment_private.valid_rule_facts(facts)
  or facts-array['grade','al_route','ca_route','nv_route','sd_route','tn_route','vt_route','dc_route','sc_route','az_route','ia_route','nj_route','continuing','selected','special_school','approved_exemption','nsw_prior','wa_leaver','wa_new_year','nt_request','nt_change','nt_senior','fl_notice','fl_end','nc_request','va_scope','va_probation','wa_transfer','wa_progress','or_standard','or_activity','or_request','mn_scope','mn_low','nh_trigger','wv_notice','wv_low','wv_repeat','us_move','ar_late','hi_change','la_bese','md_local','md_change','ne_late','nd_exception','oh_withdraw','wi_late','ga_test','ak_independent','in_transfer','in_high','in_request','ia_request','ia_midyear','mi_nonpublic','mo_under16','mo_withdraw','ut_first','wy_esa','ct_withdraw','ct_covered','ks_new','ms_late','mt_request','nm_first','vt_evidence','dc_review','ma_evaluation','ri_home_test','ri_online','pa_idea','ny_deficiency','ny_probation','attendance_order','sc_withdrawal','welsh_placement','welsh_roll','welsh_aln','ni_on_roll','ni_statement','act_request']<>'{}'::jsonb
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
 elsif pack.profile='US-AK' then question:='ak_independent';choices:='[true,false]';
 elsif pack.profile='US-AZ' then question:='az_route';choices:='[1, 2, 3, 4, 5]';
 elsif pack.profile='US-IN' then question:='in_transfer';choices:='[true,false]';
 elsif pack.profile='US-IA' then question:='ia_route';choices:='[1, 2, 3, 4]';
 elsif pack.profile='US-MI' then question:='mi_nonpublic';choices:='[true,false]';
 elsif pack.profile='US-MO' then question:='mo_under16';choices:='[true,false]';
 elsif pack.profile='US-NJ' then question:='nj_route';choices:='[1, 2, 3]';
 elsif pack.profile='US-UT' then question:='ut_first';choices:='[true,false]';
 elsif pack.profile='US-WY' then question:='wy_esa';choices:='[true,false]';
 elsif pack.profile='US-AL' then question:='al_route';choices:='[1, 2, 3]';
 elsif pack.profile='US-CA' then question:='ca_route';choices:='[1, 2, 3, 4, 5]';
 elsif pack.profile='US-CT' then question:='ct_withdraw';choices:='[true,false]';
 elsif pack.profile='US-KS' then question:='ks_new';choices:='[true,false]';
 elsif pack.profile='US-MS' then question:='ms_late';choices:='[true,false]';
 elsif pack.profile='US-MT' then question:='mt_request';choices:='[true,false]';
 elsif pack.profile='US-NV' then question:='nv_route';choices:='[1, 2, 3, 4, 5]';
 elsif pack.profile='US-NM' then question:='nm_first';choices:='[true,false]';
 elsif pack.profile='US-SD' then question:='sd_route';choices:='[1, 2, 3]';
 elsif pack.profile='US-TN' then question:='tn_route';choices:='[1, 2, 3]';
 elsif pack.profile='US-VT' then question:='vt_route';choices:='[1, 2, 3]';
 elsif pack.profile='US-DC' then question:='dc_route';choices:='[1, 2, 3]';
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
 -- For independent TN and the WV notice route, precompute the grade choices without sending a learner fact.
 for choice in select value from jsonb_array_elements('[null]'::jsonb||choices||
   case when pack.profile='US-TN' then (select jsonb_agg(jsonb_build_object('grade',n)) from generate_series(1,12) n)
    when pack.profile='US-WV' then '[1,2,3,4,5,6,7,8,9,10,11,12]'::jsonb else '[]'::jsonb end) loop
  evaluation:=authority_enrolment_private.evaluate_pack(pack.profile,pack.revision,day_at,
   jsonb_build_object('facts',case when choice='null'::jsonb then '{}'::jsonb
    when pack.profile='US-TN' and jsonb_typeof(choice)='object' then jsonb_build_object('tn_route',1,'grade',choice->'grade')
    when pack.profile='US-WV' and jsonb_typeof(choice)='number' then jsonb_build_object('wv_notice',true,'grade',choice)
    else jsonb_build_object(question,choice) end,
    'local',flags,'dates',anchors));
  variants:=variants||jsonb_build_object(case when pack.profile='US-TN' and jsonb_typeof(choice)='object' then '1-'||(choice->>'grade')
    when pack.profile='US-WV' and jsonb_typeof(choice)='number'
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
   and not (pack.profile='US-TN' and r->'missing' ? 'grade')
   and not (pack.profile='US-WV' and jsonb_typeof(choice)<>'number' and r->'missing' ? 'grade')
   and not (coalesce(question in ('al_route','ca_route','nv_route','sd_route','tn_route','vt_route','dc_route','ia_route','az_route','nj_route'),false) and choice='null'::jsonb and coalesce((r->'when') ? question,false))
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
