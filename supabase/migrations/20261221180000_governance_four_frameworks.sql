-- 4.8P.1. Expand research previews only. Preserve historical submissions and authority settings.
insert into authority_enrolment_private.legal_sources
 (jurisdiction,source_id,version,title,kind,scope_note,status,url,researched_on,review_due)
select region,region||'-P1-'||suffix||'-KB',1,title,kind,note,'reference',url,date '2026-12-21',date '2027-03-21' from (values
 ('AU-TAS','STANDARDS','Education Regulations 2017 · Schedule 1','legislation','Standards for each approved home education program.','https://www.legislation.tas.gov.au/view/whole/html/inforce/current/sr-2017-042'),
 ('AU-TAS','ACT','Education Act 2016 · ss 67–75 and 85','legislation','Applications, provisional decisions, visits, ongoing assessment and transitions.','https://www.legislation.tas.gov.au/view/whole/html/inforce/current/act-2016-051'),
 ('AU-QLD','ACT','Education (General Provisions) Act 2006 · Home education','legislation','Check age, provisional period and conditions against the current consolidation.','https://www.legislation.qld.gov.au/view/whole/html/inforce/current/act-2006-039'),
 ('AU-VIC','REGS','Victoria Education and Training Reform Regulations 2017 · Part 6','legislation','Registration notices, exemptions, deadlines and reviews.','https://content.legislation.vic.gov.au/sites/default/files/2022-06/17-44sra009%20authorised.pdf'),
 ('AU-VIC','ENTRY','VRQA · Register to home educate','guidance','Application, evidence, ongoing notices and cancellation.','https://www2.vrqa.vic.gov.au/register-home-educate'),
 ('US-TX','DISTRICT','Texas Education Agency · Home Schools letter','guidance','Curriculum assurances, withdrawal, placement and district responsibilities.','https://tea.texas.gov/administrator-addressed-taa/taa-letters/home-schools')) t(region,suffix,title,kind,note,url);
insert into authority_enrolment_private.framework_sources
 select jurisdiction,1,source_id,version from authority_enrolment_private.legal_sources where source_id like '%-P1-%-KB';
insert into authority_enrolment_private.knowledge_editions
select k.jurisdiction,k.edition+1,s.source_id,s.version,x.topic,s.title,x.summary,x.transition_note,null,date '2026-12-21',date '2027-03-21'
from (values
 ('AU-TAS','AU-TAS-P1-STANDARDS-KB','Program standards','Review the individual program, prior learning summary and applicable standards.','Separate initial and continuing applications, provisional decisions, conditional assessment and Year 10 notices.'),
 ('AU-QLD','AU-QLD-ASSURANCE-KB','Registration route','Confirm eligibility and distinguish the temporary registration from an ongoing application.','Use the confirmation date for the temporary period and the invitation date specified by QHE for annual reporting.'),
 ('AU-VIC','AU-VIC-P1-ENTRY-KB','Registration and learning plans','Check consent, supporting documents and a separate plan covering all applicable learning areas.','Keep continuation, selected review, exemption and cancellation decisions distinct.'),
 ('US-TX','US-TX-P1-DISTRICT-KB','Instruction and transfer','Check genuine teaching and the five basic curriculum goals.','Use written withdrawal and respond to relevant requests without creating a recurring district filing.'))
 x(region,source_id,topic,summary,transition_note)
 join authority_enrolment_private.legal_sources s on s.jurisdiction=x.region and s.source_id=x.source_id and s.version=1
 join lateral (select jurisdiction,edition from authority_enrolment_private.knowledge_editions where jurisdiction=x.region order by edition desc limit 1) k on true;
create or replace function authority_enrolment_private.valid_rule_facts(f jsonb) returns boolean
language plpgsql immutable set search_path='' as $$
declare k text; v jsonb;
begin
 if jsonb_typeof(f) is distinct from 'object' then return false;end if;
 for k,v in select * from jsonb_each(f) loop
  if k in ('qld_route','vic_route','tx_route') then
   if jsonb_typeof(v)<>'number' or v::text !~ '^[1-6]$' or
     v::int>(case k when 'vic_route' then 3 when 'tx_route' then 4 else 6 end) then return false;end if;
  elsif k in ('al_route','ca_route','nv_route','sd_route','tn_route','vt_route','dc_route') then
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
  elsif k in ('continuing','selected','special_school','nsw_prior','wa_leaver','wa_new_year','nt_request','nt_change','nt_senior','fl_notice','fl_end','nc_request','va_scope','va_probation','wa_transfer','wa_progress','or_standard','or_activity','or_request','mn_scope','mn_low','nh_trigger','wv_notice','wv_low','wv_repeat','us_move','ar_late','hi_change','la_bese','md_local','md_change','ne_late','nd_exception','oh_withdraw','wi_late','ga_test','ak_independent','in_transfer','in_high','in_request','ia_request','ia_midyear','mi_nonpublic','mo_under16','mo_withdraw','ut_first','wy_esa','ct_withdraw','ct_covered','ks_new','ms_late','mt_request','nm_first','vt_evidence','dc_review','vic_start','vic_request','tas_prior','tas_teen','tas_part','tas_visit','tas_monitor','tas_request','tas_y10','qld_move','vic_orders','vic_exemption','vic_change','vic_more','ma_evaluation','ri_home_test','ri_online','pa_idea','ny_deficiency','ny_probation','attendance_order','sc_withdrawal','welsh_placement','welsh_roll','welsh_aln','ni_on_roll','ni_statement','act_request','previous_school','district_service','approved_exemption') then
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
       ('three_months_before','three_months_after','last_february_friday','approval_anniversary','07-15','07-31','08-01','08-15','08-30','09-01','10-01','10-05','10-15','12-24','11-29','11-30','qld_report') or w->>'start'<>'0' or w->>'end'<>'0'))
    or w-array['anchor','start','end','calculation']<>'{}'::jsonb
    or coalesce(w->>'anchor','') not in ('expiry','registration','request','us_year','us_start','us_residence','us_receipt','us_exit','us_term','vic_year','vic_received','qld_decision','qld_anniversary','qld_notice','qld_address','vic_stop','tas_year','us_approval','term_end','departure','school_year','change_date')
    or exists(select from jsonb_each(w) x where x.key not in ('anchor','calculation') and
      (jsonb_typeof(x.value)<>'number' or x.value::text !~ '^-?[0-9]{1,4}$'))
    or (w->>'start')::int>(w->>'end')::int then raise invalid_parameter_value;end if;
  end if;
 end loop;
 return new;
end $$;
create or replace view authority_enrolment_private.preview_packs with (security_invoker=true) as
 select profile,revision,jurisdiction,pathway,zone,valid_from,valid_until,source,source_url,
 case
 when profile='AU-TAS' and revision=1 then rules||$rules$[
 {"id": "entry", "module": "registration", "label": "Apply for each child before starting", "basis": "Use the approved form, current identity and parental evidence and a proposed one-year program. Keep the child enrolled and attending as required until provisional or full approval is confirmed. Filing alone is insufficient.", "owner": "family", "mode": "required", "when": {"continuing": false}, "handling": "submit"},
 {"id": "program", "module": "program", "label": "Prepare an individual Home Education Program", "basis": "Name the educator and address. Identify who teaches each part where parents share provision. Plan learning for this child for the proposed year. Submit with the application under section 67.", "owner": "family", "mode": "required", "handling": "submit"},
 {"id": "hep_needs", "module": "program", "label": "Diverse learning needs", "basis": "Schedule 1 · Describe individual needs, interests and suitable adjustments. Include in the same program.", "owner": "family", "mode": "required"},
 {"id": "hep_research", "module": "program", "label": "Educator preparation", "basis": "Schedule 1 · Show the research and understanding behind the learning you will provide. Include in the same program.", "owner": "family", "mode": "required"},
 {"id": "hep_pedagogy", "module": "program", "label": "Teaching approach", "basis": "Schedule 1 · Explain the methods, delivery and how they support your aims. Include in the same program.", "owner": "family", "mode": "required"},
 {"id": "hep_wellbeing", "module": "program", "label": "Safety, health and wellbeing", "basis": "Schedule 1 · Explain how these topics will be taught. Include in the same program.", "owner": "family", "mode": "required"},
 {"id": "hep_relationships", "module": "program", "label": "Interpersonal skills", "basis": "Schedule 1 · Describe opportunities for friendships, respectful relationships and communication within and beyond the immediate community. Include in the same program.", "owner": "family", "mode": "required"},
 {"id": "hep_literacy", "module": "program", "label": "Literacy", "basis": "Schedule 1 · Describe a language-rich environment and opportunities to develop speaking, reading, writing and communication. Include in the same program.", "owner": "family", "mode": "required"},
 {"id": "hep_numeracy", "module": "program", "label": "Numeracy", "basis": "Schedule 1 · Describe how everyday experiences and planned activities develop and practise mathematical concepts. Include in the same program.", "owner": "family", "mode": "required"},
 {"id": "hep_breadth", "module": "program", "label": "Breadth of learning", "basis": "Schedule 1 · Identify the range of learning areas and explain how these meet individual needs. Include in the same program.", "owner": "family", "mode": "required"},
 {"id": "hep_future", "module": "program", "label": "Future pathways from age 13", "basis": "Schedule 1 · Describe support for planning further education, training or employment. Include in the same program.", "owner": "family", "mode": "required", "when": {"tas_teen": true}},
 {"id": "hep_evaluation", "module": "program", "label": "Evaluation", "basis": "Schedule 1 · Explain how progress will be assessed and how that will guide the next program. Include in the same program.", "owner": "family", "mode": "required"},
 {"id": "summary_renew", "module": "progress", "label": "Include a summary of activities and learning", "basis": "Section 67(5) covers current approved provision and provision during the previous 12 months. Link actual learning to the standards in the child’s summary and proposed program.", "owner": "family", "mode": "required", "when": {"continuing": true}, "handling": "submit"},
 {"id": "summary_return", "module": "progress", "label": "Include a summary of activities and learning", "basis": "Section 67(5) covers current approved provision and provision during the previous 12 months. Link actual learning to the standards in the child’s summary and proposed program.", "owner": "family", "mode": "required", "when": {"continuing": false, "tas_prior": true}, "handling": "submit"},
 {"id": "part", "module": "reporting", "label": "Include written in-principle approval for part-time schooling", "basis": "Explain the course and reasons in the program. Attach the principal’s written approval for one school. Check permitted attendance and any exception with the Registrar before relying on it.", "owner": "family", "mode": "required", "when": {"tas_part": true}, "handling": "submit"},
 {"id": "interim", "module": "registration", "label": "Assess provisional approval separately", "basis": "Check the standards, seek and consider advisory council advice, communicate conditions and retain the final decision for section 69. A provisional decision does not decide the outcome.", "owner": "registrar", "mode": "required", "when": {"continuing": false}},
 {"id": "visit", "module": "visits", "label": "Prepare for the arranged registration visit", "basis": "Have the child present for the agreed visit format. Show evidence of the proposed program. Discuss adaptations with the officer. The usual visit timing is guidance, not an automatic deadline.", "owner": "family", "mode": "required", "when": {"tas_visit": true}, "handling": "inspect"},
 {"id": "assessment", "module": "evaluation", "label": "Complete the registration report", "basis": "Under section 68, summarise the visit, assess the standards, recommend approval, amendment or conditions as appropriate and send the report to the Registrar and advisory council.", "owner": "officer", "mode": "required"},
 {"id": "decision", "module": "correspondence", "label": "Notify the parent of the determination in writing", "basis": "Consider the report and advisory council advice, check statutory discretion, explain any refusal and identify applicable review rights. Record relevant conditions and the approved educators.", "owner": "registrar", "mode": "required"},
 {"id": "monitor", "module": "evaluation", "label": "Assess delivery under section 75", "basis": "Check continued compliance with the standards and sufficient delivery. Obtain an officer report and consider council advice, amendments and conditions. Do not presume a breach.", "owner": "registrar", "mode": "required", "when": {"tas_monitor": true}},
 {"id": "response", "module": "reporting", "label": "Respond to the Registrar’s written information request", "basis": "Follow the specified scope, recipient, delivery method, place and period. Use the official channel for documents. A record on MyLearna does not constitute submission.", "owner": "family", "mode": "required", "when": {"tas_request": true}, "handling": "submit"},
 {"id": "transition", "module": "reporting", "label": "Complete the applicable Year 10 equivalent notice by 24 December", "basis": "Under section 85 the parent and child notify the Registrar if continuing home education, or provide the proposed learning program notice to the Secretary if leaving. Check the applicable form and signatories.", "owner": "family", "mode": "required", "when": {"tas_y10": true}, "handling": "submit", "window": {"anchor": "tas_year", "start": 0, "end": 0, "calculation": "12-24"}},
 {"id": "entry_consent", "module": "conditions", "label": "Treat the visit as unrestricted permission to enter a home", "basis": "Confirm statutory consent for premises access and inspection. Agree on the appropriate visit format.", "owner": "authority", "mode": "prohibited"},
 {"id": "hours", "module": "conditions", "label": "Impose a universal school timetable", "basis": "Check sufficient delivery against the approved program. Section 67 allows flexibility in days and hours.", "owner": "authority", "mode": "prohibited"}
]$rules$::jsonb
 when profile='AU-QLD' and revision=1 then (select jsonb_agg(x) from jsonb_array_elements(rules) x where x->>'id'='access')||$rules$[
 {"id": "eligibility", "module": "eligibility", "label": "Check Queensland home education eligibility", "basis": "Check Queensland residence and parental responsibility. On 31 December of the year registration takes effect the child must be at least five years and six months and under 18. Confirm eligibility with QHE.", "owner": "family", "mode": "required"},
 {"id": "dual", "module": "conditions", "label": "Maintain school enrolment during home education registration", "basis": "A child cannot be enrolled at a state or non-state school while registered for home education. Coordinate the transition with the school and QHE.", "owner": "authority", "mode": "prohibited"},
 {"id": "entry", "module": "reporting", "label": "Lodge the approved ongoing application with QHE", "basis": "Prepare readable copies proving the child’s age and parental responsibility. Check relevant court orders and any additional evidence on the current form. Use the official portal, email or post.", "owner": "family", "mode": "required", "when": {"qld_route": 1}, "handling": "submit"},
 {"id": "plan", "module": "program", "label": "Include a summary of the coming year’s educational program", "basis": "Plan high-quality learning appropriate to age, ability and aptitude. Explain learning experiences, resources, support and how you will assess progress. A parent may teach or engage a Queensland registered teacher.", "owner": "family", "mode": "required", "when": {"qld_route": 1}, "handling": "submit"},
 {"id": "pending", "module": "registration", "label": "Check provisional status pending a decision", "basis": "Lodging an application in the approved form gives provisional registration pending QHE’s decision. Confirm receipt and respond to any request. The separate temporary 60-day limit does not govern this route.", "owner": "family", "mode": "required", "when": {"qld_route": 2}},
 {"id": "decision", "module": "evaluation", "label": "Check the 90-day decision period", "basis": "Sections 213–215. Use receipt of the application or, for a section 211 request, receipt of the required further material. Check deemed refusal and review rights with a human decision-maker. Issue the certificate or information notice.", "owner": "authority", "mode": "required", "when": {"qld_route": 2}, "window": {"anchor": "qld_decision", "start": 0, "end": 90}},
 {"id": "conditions", "module": "conditions", "label": "Check any conditions on the registration certificate", "basis": "Check specific conditions and information notices against sections 218–219. Verify any proposed change and response rights.", "owner": "officer", "mode": "required"},
 {"id": "temporary", "module": "reporting", "label": "Request temporary provisional registration in writing", "basis": "Apply separately per child. Include the request, parent names, child’s name, birth date and Queensland address, confirmation of no school enrolment and proof of age and parental responsibility.", "owner": "family", "mode": "required", "when": {"qld_route": 3}, "handling": "submit"},
 {"id": "end", "module": "registration", "label": "Check the end of the temporary 60-day registration", "basis": "Use the QHE confirmation notice date, not the application date. Confirm the actual end with QHE and arrange the next education pathway before expiry.", "owner": "family", "mode": "required", "when": {"qld_route": 3}, "window": {"anchor": "qld_notice", "start": 0, "end": 60}},
 {"id": "no_report", "module": "conditions", "label": "Require an annual report for temporary provisional registration", "basis": "The 60-day provision has no annual report requirement.", "owner": "authority", "mode": "prohibited", "when": {"qld_route": 3}},
 {"id": "no_plan", "module": "conditions", "label": "Require an educational program with the temporary request", "basis": "Keep the ongoing application requirements separate.", "owner": "authority", "mode": "prohibited", "when": {"qld_route": 3}},
 {"id": "progress", "module": "progress", "label": "Submit the annual educational progress report", "basis": "The parent submits the approved form and written progress evidence. Section 217 sets a window three to two calendar months before the anniversary. Check the exact invitation date. QHE also accepts email or post.", "owner": "family", "mode": "required", "when": {"qld_route": 4}, "handling": "submit", "window": {"anchor": "qld_anniversary", "start": 0, "end": 0, "calculation": "qld_report"}},
 {"id": "next_program", "module": "program", "label": "Include the updated program for the coming year", "basis": "For continuing registration, update the summary to reflect progress, age, ability and aptitude. Use the approved report form. Supporting templates remain optional.", "owner": "family", "mode": "required", "when": {"qld_route": 4}, "handling": "submit"},
 {"id": "final_report", "module": "progress", "label": "Submit the report due for the current year", "basis": "Where a report is due, the parent submits the approved form and written progress evidence by the invitation deadline. Confirm the end date and surrender status. No next-year program for a non-continuing child.", "owner": "family", "mode": "required", "when": {"qld_route": 5}, "handling": "submit", "window": {"anchor": "qld_anniversary", "start": 0, "end": 0, "calculation": "qld_report"}},
 {"id": "template", "module": "reporting", "label": "Use sample templates if helpful", "basis": "The samples are optional. The official reporting form is separate.", "owner": "family", "mode": "optional", "when": {"qld_route": 4}},
 {"id": "final_template", "module": "reporting", "label": "Use sample templates if helpful", "basis": "The samples are optional. The official reporting form is separate.", "owner": "family", "mode": "optional", "when": {"qld_route": 5}},
 {"id": "surrender", "module": "reporting", "label": "Notify QHE of surrender", "basis": "Use the official surrender process. Check the effective date, include the receiving school if applicable and confirm the next education arrangement.", "owner": "family", "mode": "required", "when": {"qld_route": 6}, "handling": "submit"},
 {"id": "address", "module": "reporting", "label": "Notify QHE within 28 days of a change of usual home address", "basis": "Use the amendment process for a registered child. Confirm ongoing eligibility if moving interstate.", "owner": "family", "mode": "required", "when": {"qld_move": true}, "handling": "submit", "window": {"anchor": "qld_address", "start": 0, "end": 28}}
]$rules$::jsonb
 when profile='AU-VIC' and revision=1 then rules||$rules$[
 {"id": "year_start", "module": "reporting", "label": "Apply by 30 November for a start at the beginning of the next school year", "basis": "Regulation 72. Use the preceding year for this filing. For a different start during the year, apply at any time and wait for approval.", "owner": "family", "mode": "required", "when": {"vic_route": 1, "vic_start": true}, "handling": "submit", "window": {"anchor": "vic_year", "start": 0, "end": 0, "calculation": "11-30"}},
 {"id": "information", "module": "reporting", "label": "Respond to the VRQA’s formal request", "basis": "Under regulations 79 and 82, supply only the information requested, within the stated period and in the specified manner and form.", "owner": "family", "mode": "required", "when": {"vic_route": 2, "vic_request": true}, "handling": "submit"},
 {"id": "review_notice", "module": "correspondence", "label": "Give a written review notice and outcome", "basis": "Set out scope, process and timeline. Keep requests specific. Notify the parent in writing of the outcome and any unmet requirements as soon as practicable under regulations 82–83.", "owner": "authority", "mode": "required", "when": {"selected": true}},
 {"id": "entry", "module": "registration", "label": "Apply to the VRQA for home education", "basis": "Provide the Victorian residential address, official child name and birth date evidence, parental responsibility documents and any name changes. Complete all sections and obtain required declarations and signatures.", "owner": "family", "mode": "required", "when": {"vic_route": 1}, "handling": "submit"},
 {"id": "orders", "module": "reporting", "label": "Provide relevant court orders and evidence of required consent", "basis": "If orders establish equal shared parental responsibility, provide both parents’ applications or the other parent’s written consent. Check all applicable education orders. Submit directly to the VRQA.", "owner": "family", "mode": "required", "when": {"vic_route": 1, "vic_orders": true}, "handling": "submit"},
 {"id": "plan", "module": "program", "label": "Attach a learning plan for each child", "basis": "Describe when and where learning happens, how instruction is delivered and recorded, what the child will learn and the specific resources and activities. Tailor the plan to the child’s level and needs.", "owner": "family", "mode": "required", "when": {"vic_route": 1}, "handling": "submit"},
 {"id": "areas", "module": "curriculum", "label": "Explain coverage across eight learning areas", "basis": "Cover English, mathematics, science, humanities and social sciences, the arts, languages, health and physical education, and technologies. Identify any partial enrolment, teaching arrangements and exemption requests.", "owner": "family", "mode": "required", "when": {"vic_route": 1}},
 {"id": "exemption", "module": "reporting", "label": "Explain any requested learning area exemption", "basis": "Identify each area and explain why instruction would be unreasonable for this child. Tutors or partial school enrolment alone do not require an exemption. Confirm the VRQA decision before relying on it.", "owner": "family", "mode": "required", "when": {"vic_route": 1, "vic_exemption": true}, "handling": "submit"},
 {"id": "wait", "module": "registration", "label": "Maintain school enrolment pending approval", "basis": "For children aged 6 to under 17, remain enrolled and attend until approval unless lawfully excused. Discuss difficulties with the principal. Filing an application is not approval.", "owner": "family", "mode": "required", "when": {"vic_route": 1}},
 {"id": "extra", "module": "reporting", "label": "Respond to the request for additional information", "basis": "Follow the request’s specified period, form and manner under regulation 73. Confirm the 28-day guidance with the VRQA.", "owner": "family", "mode": "required", "when": {"vic_route": 1, "vic_more": true}, "handling": "submit"},
 {"id": "decision", "module": "evaluation", "label": "Assess the complete application and communicate the outcome", "basis": "Notify in writing within 28 days of a compliant application. Include the registration date and exemption terms where applicable. Explain appeal or reapplication after refusal.", "owner": "authority", "mode": "required", "when": {"vic_route": 1}, "window": {"anchor": "vic_received", "start": 0, "end": 28}},
 {"id": "delivery", "module": "program", "label": "Provide regular, efficient instruction", "basis": "Substantially cover the eight areas, subject only to confirmed exemptions. Instruction must be consistent with the principles and practice of Australian democracy under regulation 76. Record outcomes.", "owner": "family", "mode": "required", "when": {"vic_route": 2}},
 {"id": "annual", "module": "reporting", "label": "Notify the VRQA in writing before 30 November", "basis": "Regulation 78. State whether each child will continue next year. Use the annual email or contact the VRQA if it is missing. The last calendar day before 30 November is 29 November.", "owner": "family", "mode": "required", "when": {"vic_route": 2}, "handling": "submit", "window": {"anchor": "vic_year", "start": 0, "end": 0, "calculation": "11-29"}},
 {"id": "change", "module": "reporting", "label": "Notify the VRQA of changes to registration details", "basis": "Use the written amendment form as soon as practicable for the child’s name, responsible parent, contact details or home education address. Return it directly to the VRQA.", "owner": "family", "mode": "required", "when": {"vic_route": 2, "vic_change": true}, "handling": "submit"},
 {"id": "stop", "module": "reporting", "label": "Inform the VRQA within 14 days of stopping", "basis": "Notify in writing with the cessation date. Advance notice is permitted. When moving to a school, confirm the school has accepted enrolment before cancelling. Do not rely on the school to notify the VRQA.", "owner": "family", "mode": "required", "when": {"vic_route": 3}, "handling": "submit", "window": {"anchor": "vic_stop", "start": 0, "end": 14}},
 {"id": "prescribe", "module": "conditions", "label": "Require the Victorian Curriculum or a commercial program", "basis": "Assess substantial coverage and the approved exemptions. Families may use subject-based, activity-based or other suitable plans.", "owner": "authority", "mode": "prohibited"}
]$rules$::jsonb
 when profile='US-TX' and revision=1 then rules||$rules$[
 {"id": "samples", "module": "records", "label": "Keep work samples for your own use if helpful", "basis": "Examples of learning can support later placement or help describe the course of study. This creates no annual submission.", "owner": "family", "mode": "optional", "when": {"tx_route": 1}, "handling": "private"},
 {"id": "genuine", "module": "program", "label": "Provide genuine instruction using a curriculum", "basis": "Teach in good faith using a curriculum in visual form, such as books, workbooks or on-screen content. Buying materials alone does not establish instruction.", "owner": "family", "mode": "required"},
 {"id": "reading", "module": "curriculum", "label": "Include reading in the course of study", "basis": "Texas curriculum goal. Subjects may be integrated. This entry does not request a separate report or portfolio upload.", "owner": "family", "mode": "required"},
 {"id": "spelling", "module": "curriculum", "label": "Include spelling in the course of study", "basis": "Texas curriculum goal. Subjects may be integrated. This entry does not request a separate report or portfolio upload.", "owner": "family", "mode": "required"},
 {"id": "grammar", "module": "curriculum", "label": "Include grammar in the course of study", "basis": "Texas curriculum goal. Subjects may be integrated. This entry does not request a separate report or portfolio upload.", "owner": "family", "mode": "required"},
 {"id": "math", "module": "curriculum", "label": "Include mathematics in the course of study", "basis": "Texas curriculum goal. Subjects may be integrated. This entry does not request a separate report or portfolio upload.", "owner": "family", "mode": "required"},
 {"id": "citizenship", "module": "curriculum", "label": "Include good citizenship in the course of study", "basis": "Texas curriculum goal. Subjects may be integrated. This entry does not request a separate report or portfolio upload.", "owner": "family", "mode": "required"},
 {"id": "withdraw", "module": "reporting", "label": "Notify the current public school in writing", "basis": "Use the district withdrawal form or a signed and dated parent or guardian letter stating the student is home schooled and when instruction began. Keep a private copy.", "owner": "family", "mode": "required", "when": {"tx_route": 2}, "handling": "submit"},
 {"id": "release", "module": "correspondence", "label": "Process the written withdrawal", "basis": "Confirm receipt and record the appropriate district withdrawal reason. A personal appearance or syllabus review is not a prerequisite.", "owner": "authority", "mode": "required", "when": {"tx_route": 2}},
 {"id": "inspection", "module": "conditions", "label": "Require an in-person appearance or curriculum inspection to withdraw", "basis": "A district assurance request is separate from withdrawal.", "owner": "authority", "mode": "prohibited", "when": {"tx_route": 2}},
 {"id": "assurance", "module": "correspondence", "label": "Check the district’s written request for assurance", "basis": "Confirm the specific request and reply through the district channel. A letter may confirm home education and coverage of the five basic goals. Escalate disputed scope for individual review.", "owner": "family", "mode": "required", "when": {"tx_route": 3}, "handling": "inspect"},
 {"id": "annual", "module": "conditions", "label": "Require an annual district assurance letter", "basis": "A specific written enquiry does not create a recurring filing.", "owner": "authority", "mode": "prohibited"},
 {"id": "placement", "module": "evaluation", "label": "Review placement and credit on return", "basis": "Apply equivalent procedures to transfers from unaccredited private schools. Consider coursework or appropriate assessments. Keep placement decisions separate from withdrawal.", "owner": "authority", "mode": "required", "when": {"tx_route": 4}},
 {"id": "transfer", "module": "records", "label": "Gather coursework for placement if helpful", "basis": "Ask the receiving school about transfer evidence and credit assessment. Keep materials private unless requested through the appropriate process.", "owner": "family", "mode": "optional", "when": {"tx_route": 4}, "handling": "private"}
]$rules$::jsonb
 when profile='GB-ENG' and revision=1 then rules||$rules$[
 {"id": "order", "module": "eligibility", "label": "Obtain council permission for a school attendance order", "basis": "If attending under an order, secure council permission before home education. This check is separate from school type.", "owner": "family", "mode": "required", "when": {"attendance_order": true}},
 {"id": "mainstream", "module": "adjustments", "label": "Require consent solely for a mainstream EHC plan", "basis": "An education, health and care plan alone does not trigger special school consent. Check orders separately.", "owner": "authority", "mode": "prohibited", "when": {"special_school": false}},
 {"id": "enquiry", "module": "suitability", "label": "Consider an informal suitability enquiry", "basis": "The council can enquire about provision. A part-time attendance arrangement requires school agreement.", "owner": "officer", "mode": "local"}
]$rules$::jsonb
 when profile='US-NY' and revision=1 then (
  select jsonb_agg(case r->>'id'
   when 'intent' then r||'{"basis":"Notify the resident superintendent by 1 July annually. For a decision to begin or a move into the district after the school year starts, notify within 14 days after beginning instruction there."}'::jsonb
   when 'plan' then r||'{"basis":"File by the later of 15 August or four weeks after receiving district materials. Include name, age, grade, required subjects and resources, instructors and evenly spaced quarterly report dates."}'::jsonb
   when 'quarterly' then r||'{"basis":"Use IHIP dates. Include hours, material covered per subject and grades or narrative progress. Explain in writing any subject below 80% of planned quarterly coverage. Confirm partial years separately."}'::jsonb
   when 'annual' then r||'{"label":"File the assessment with the fourth quarterly report","handling":"submit","basis":"Use an accepted norm-referenced test or eligible narrative. Narratives can be annual in grades 1–3 and at most every other year in 4–8. Grades 9–12 use testing. Confirm evaluator consent and prior history."}'::jsonb
   else r end order by ord) from jsonb_array_elements(rules) with ordinality t(r,ord)
 )||$rules$[
 {"id": "materials", "module": "correspondence", "label": "Provide the regulation and IHIP form", "basis": "Send both within ten business days after receipt of the notice. Assist on request. Use the district business calendar.", "owner": "authority", "mode": "required"},
 {"id": "response", "module": "evaluation", "label": "Review the individual plan and communicate any deficiencies", "basis": "Respond by the later of 31 August or ten business days after receipt. State deficiencies in writing. Review revisions by the later of 30 September or 15 days after receipt.", "owner": "authority", "mode": "required"},
 {"id": "revision", "module": "program", "label": "Correct a notified IHIP deficiency", "basis": "Submit a revised plan by the later of 15 September or 15 days after receiving the deficiency notice. Check appeal rights if disagreement continues.", "owner": "family", "mode": "required", "when": {"ny_deficiency": true}, "handling": "submit"},
 {"id": "attendance", "module": "attendance", "label": "Provide the equivalent of 180 instructional days and keep attendance", "basis": "Observe district absence policy. Make attendance records available on request. The annual grade-specific hours also apply.", "owner": "family", "mode": "required", "handling": "private"},
 {"id": "remediation", "module": "interventions", "label": "Submit a remediation plan following confirmed probation", "basis": "Address identified deficiencies with the district under section 100.10(i). Missing evidence alone does not establish probation.", "owner": "family", "mode": "required", "when": {"ny_probation": true}}
]$rules$::jsonb else rules end rules
 from authority_enrolment_private.rule_packs;


create temporary table four_validation (like authority_enrolment_private.rule_packs) on commit drop;
create trigger validate_four before insert on four_validation for each row execute function authority_enrolment_private.validate_pack();
insert into four_validation select * from authority_enrolment_private.preview_packs where profile in ('AU-QLD','AU-TAS','AU-VIC','US-TX');
do $$begin if (select count(*) from four_validation)<>4 then raise exception 'Missing preview';end if;end $$;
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
 if p_profile in ('GB-ENG','US-NY','AU-TAS','AU-QLD','AU-VIC','US-TX') and p_day<date '2026-12-21' then
  select * into p from authority_enrolment_private.rule_packs where profile=p_profile and revision=p_revision;
 end if;
 if jsonb_typeof(p_inputs) is distinct from 'object' or octet_length(p_inputs::text)>8192
 or p_inputs-array['facts','dates','local']<>'{}'::jsonb
 or not authority_enrolment_private.valid_rule_facts(facts) or jsonb_typeof(anchors)<>'object'
 or jsonb_typeof(switches)<>'object' then raise invalid_parameter_value;end if;
 -- Retain explicit historical annual-report scenarios. A generic unknown is never a filing.
 if p_profile='AU-QLD' and p_day>=date '2026-12-21' and facts ? 'continuing' then
  if facts ? 'qld_route' then raise invalid_parameter_value;end if;
  facts:=(facts-'continuing')||jsonb_build_object('qld_route',case when (facts->>'continuing')::boolean then 4 else 5 end);
 end if;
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
  if (p_profile='US-TX' and facts @> '{"tx_route":4}' and r->>'id' in ('genuine','reading','spelling','grammar','math','citizenship'))
    or (p_profile='AU-VIC' and facts @> '{"vic_route":1}' and r->>'id' in ('area','review','review_meeting','review_notice')) then
   status:='outside';reason:='This rule belongs to a different stage.';missing:='[]';
  elsif p_profile='US-CT' and ((r->>'id'='contact' and p_day>=date '2027-07-01')
    or (r->>'id' in ('withdraw','clearance') and p_day<date '2027-07-01')
    or (r->>'id'='intent' and p_day<date '2028-07-01')) then
   status:='outside';reason:='Outside the relevant Connecticut school year.';missing:='[]';
  elsif exists(select from jsonb_each(r->'when') where facts ? key and facts->key<>value) then
   status:='outside';reason:='The known facts exclude this rule.';missing:='[]';
  elsif missing<>'[]'::jsonb then status:='review';reason:='Confirm missing facts before applying this rule.';
  elsif r->>'mode'='prohibited' then status:='blocked';reason:='This request is prohibited.';
  elsif r->>'mode'='local' and not coalesce((switches->>(r->>'id'))::boolean,false) then
    status:='disabled';reason:='Local option left off.';
  elsif p_profile='AU-QLD' and w->>'calculation'='qld_report' and not anchors ? 'qld_anniversary' then
   status:='required';reason:='Reporting applies. Check the invitation for the exact due date.';missing:='["qld_anniversary"]';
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
     when '07-15','07-31','08-01','08-15','08-30','09-01','10-01','10-05','10-15','12-24','11-29','11-30' then
      opens:=null;
      due:=make_date(extract(year from base)::int,left(w->>'calculation',2)::int,right(w->>'calculation',2)::int);
     when 'qld_report' then opens:=(base-interval '3 months')::date;due:=(base-interval '2 months')::date;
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
  if p_profile='AU-VIC' and r->>'id'='stop' and status='upcoming' then opens:=null;status:='required';reason:='Written advance notice is permitted.';end if;
  if status='review' then needs_review:=true;end if;
  items:=items||jsonb_build_array(r||jsonb_build_object('status',status,'reason',reason,'missing',missing,'opens',opens,'due',due));
 end loop;
 return jsonb_build_object('engine',1,'preview',true,'profile',p.profile,'revision',p.revision,'zone',p.zone,
  'source',p.source,'url',p.source_url,'day',p_day,'review',needs_review,'items',items);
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
    when 'AU-TAS/entry' then 'entry'
    when 'AU-TAS/program' then 'planning'
    when 'AU-TAS/hep_needs' then 'planning'
    when 'AU-TAS/hep_research' then 'planning'
    when 'AU-TAS/hep_pedagogy' then 'planning'
    when 'AU-TAS/hep_wellbeing' then 'planning'
    when 'AU-TAS/hep_relationships' then 'planning'
    when 'AU-TAS/hep_literacy' then 'planning'
    when 'AU-TAS/hep_numeracy' then 'planning'
    when 'AU-TAS/hep_breadth' then 'planning'
    when 'AU-TAS/hep_future' then 'planning'
    when 'AU-TAS/hep_evaluation' then 'planning'
    when 'AU-TAS/summary_renew' then 'assessment'
    when 'AU-TAS/summary_return' then 'assessment'
    when 'AU-TAS/part' then 'notices'
    when 'AU-TAS/interim' then 'entry'
    when 'AU-TAS/visit' then 'review'
    when 'AU-TAS/assessment' then 'review'
    when 'AU-TAS/decision' then 'coordination'
    when 'AU-TAS/monitor' then 'review'
    when 'AU-TAS/response' then 'notices'
    when 'AU-TAS/transition' then 'notices'
    when 'AU-TAS/entry_consent' then 'review'
    when 'AU-TAS/hours' then 'provision'
    when 'AU-QLD/eligibility' then 'entry'
    when 'AU-QLD/dual' then 'entry'
    when 'AU-QLD/entry' then 'notices'
    when 'AU-QLD/plan' then 'planning'
    when 'AU-QLD/pending' then 'entry'
    when 'AU-QLD/decision' then 'review'
    when 'AU-QLD/conditions' then 'review'
    when 'AU-QLD/temporary' then 'notices'
    when 'AU-QLD/end' then 'renewal'
    when 'AU-QLD/no_report' then 'reports'
    when 'AU-QLD/no_plan' then 'planning'
    when 'AU-QLD/final_report' then 'reports'
    when 'AU-QLD/final_template' then 'templates'
    when 'AU-QLD/surrender' then 'notices'
    when 'AU-QLD/address' then 'notices'
    when 'AU-VIC/year_start' then 'notices'
    when 'AU-VIC/information' then 'notices'
    when 'AU-VIC/review_notice' then 'coordination'
    when 'AU-VIC/entry' then 'entry'
    when 'AU-VIC/orders' then 'notices'
    when 'AU-VIC/plan' then 'planning'
    when 'AU-VIC/areas' then 'curriculum'
    when 'AU-VIC/exemption' then 'notices'
    when 'AU-VIC/wait' then 'entry'
    when 'AU-VIC/extra' then 'notices'
    when 'AU-VIC/decision' then 'review'
    when 'AU-VIC/delivery' then 'provision'
    when 'AU-VIC/annual' then 'notices'
    when 'AU-VIC/change' then 'notices'
    when 'AU-VIC/stop' then 'notices'
    when 'AU-VIC/prescribe' then 'curriculum'
    when 'US-TX/samples' then 'records'
    when 'US-TX/genuine' then 'provision'
    when 'US-TX/reading' then 'curriculum'
    when 'US-TX/spelling' then 'curriculum'
    when 'US-TX/grammar' then 'curriculum'
    when 'US-TX/math' then 'curriculum'
    when 'US-TX/citizenship' then 'curriculum'
    when 'US-TX/withdraw' then 'notices'
    when 'US-TX/release' then 'coordination'
    when 'US-TX/inspection' then 'withdrawal'
    when 'US-TX/assurance' then 'review'
    when 'US-TX/annual' then 'reports'
    when 'US-TX/placement' then 'review'
    when 'US-TX/transfer' then 'records'
    else 'unclassified' end end as topic
 ), detail as (
  select topic,case when topic='reports' then case region||'/'||(r->>'id') when 'US-NY/quarterly' then 4 when 'AU-QLD/progress' then 1 when 'AU-ACT/progress' then 1 end
    when topic='hours' and region='US-NY' then case when (r#>>'{when,grade}')::int<=6 then 900 else 990 end end as amount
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
  or scenario-array['vic_year','vic_received','qld_decision','qld_anniversary','qld_notice','qld_address','vic_stop','tas_year','facts','expiry','fullYear','profiles','registration','departure','school_year','change_date','request','us_year','us_start','us_residence','us_receipt','us_exit','us_term','us_approval']<>'{}'::jsonb
  or not authority_enrolment_private.valid_rule_facts(facts)
  or facts-array['qld_route','vic_route','tx_route','grade','al_route','ca_route','nv_route','sd_route','tn_route','vt_route','dc_route','sc_route','az_route','ia_route','nj_route','continuing','selected','special_school','approved_exemption','nsw_prior','wa_leaver','wa_new_year','nt_request','nt_change','nt_senior','fl_notice','fl_end','nc_request','va_scope','va_probation','wa_transfer','wa_progress','or_standard','or_activity','or_request','mn_scope','mn_low','nh_trigger','wv_notice','wv_low','wv_repeat','us_move','ar_late','hi_change','la_bese','md_local','md_change','ne_late','nd_exception','oh_withdraw','wi_late','ga_test','ak_independent','in_transfer','in_high','in_request','ia_request','ia_midyear','mi_nonpublic','mo_under16','mo_withdraw','ut_first','wy_esa','ct_withdraw','ct_covered','ks_new','ms_late','mt_request','nm_first','vt_evidence','dc_review','vic_start','vic_request','tas_prior','tas_teen','tas_part','tas_visit','tas_monitor','tas_request','tas_y10','qld_move','vic_orders','vic_exemption','vic_change','vic_more','ma_evaluation','ri_home_test','ri_online','pa_idea','ny_deficiency','ny_probation','attendance_order','sc_withdrawal','welsh_placement','welsh_roll','welsh_aln','ni_on_roll','ni_statement','act_request']<>'{}'::jsonb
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
  'originId',a->>'id','destinationId',b->>'id','originLabel',a->>'label','destinationLabel',b->>'label','kind',case b->>'mode'
   when 'prohibited' then 'blocked transfer' else 'family choice' end) order by a->>'profile',b->>'profile'),'[]')
 into alerts from jsonb_array_elements(matrix) a cross join jsonb_array_elements(matrix) b
 where a->>'topic'=b->>'topic' and a->>'profile'<>b->>'profile' and a->>'mode'='required'
  and a->>'status' in ('required','in_window','upcoming') and a->>'owner'='family' and b->>'status' in ('blocked','optional') and b->>'mode' in ('prohibited','optional');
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
 if pack.profile='AU-QLD' then question:='qld_route';choices:='[1,2,3,4,5,6]';
 elsif pack.profile='AU-VIC' then question:='vic_route';choices:='[1,2,3]';
 elsif pack.profile='US-TX' then question:='tx_route';choices:='[1,2,3,4]';
 elsif pack.profile in ('AU-TAS','AU-ACT','AU-SA','AU-NT','AU-WA') then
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
   and not (coalesce(question in ('qld_route','vic_route','tx_route','al_route','ca_route','nv_route','sd_route','tn_route','vt_route','dc_route','ia_route','az_route','nj_route'),false) and choice='null'::jsonb and coalesce((r->'when') ? question,false))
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
create or replace function authority_enrolment_private.review_focus() returns table(region text,focus text)
language sql immutable set search_path='' as $$
 values
 ('AU-ACT','Reconcile the annual progress report with renewal timing and records available on request.'),
 ('AU-NSW','Check initial registration, continued school attendance and renewal lead times separately.'),
 ('AU-NT','Check annual approval, changes of details and the senior secondary pathway.'),
 ('AU-QLD','Verify the temporary confirmation date, ongoing application, reporting invitation and change or surrender events.'),
 ('AU-SA','Confirm school enrolment and exemption status before applying a renewal interval.'),
 ('AU-TAS','Verify the individual program against Schedule 1, prior provision, visit consent, reassessment and section 85 transition.'),
 ('AU-VIC','Check current consent orders, learning plan, area-specific decisions, continuation and cessation.'),
 ('AU-WA','Separate first registration, leaving school, change of year and moderator evaluation.'),
 ('GB-ENG','Verify current commencement orders, roll removal exceptions and attendance orders.'),
 ('GB-NIR','Distinguish the school letter from the authority form and check statement-specific duties.'),
 ('GB-SCT','Check prior consent exceptions and whether proposed contact is voluntary.'),
 ('GB-WLS','Separate present duties from reform proposals and verify additional learning needs arrangements.'),
 ('US-AK','Check the independent exception against district correspondence and private school enrolment.'),
 ('US-AL','Confirm which reporting duties fall on the tutor, principal teacher or church school.'),
 ('US-AR','Verify withdrawal, transfer and waiting period exceptions against the annual notice.'),
 ('US-AZ','Check age evidence alternatives, resumption and the separate scholarship agreement.'),
 ('US-CA','Check operator status and late openings before calculating the affidavit period.'),
 ('US-CO','Verify instructor eligibility, subject coverage and assessment alternatives for each grade.'),
 ('US-CT','Check July 2027 withdrawal and July 2028 intent triggers separately. Verify updated forms and exceptions.'),
 ('US-DC','Check business days, waiver decisions, cessation and the scope of written review requests.'),
 ('US-DE','Verify which nonpublic school operator handles opening, enrolment and attendance reporting.'),
 ('US-FL','Check portfolio retention, annual evaluation alternatives and termination timing.'),
 ('US-GA','Confirm declaration timing, subject coverage and progress record retention.'),
 ('US-HI','Reconcile the two FAQ links and distinguish transition notices from annual progress reports.'),
 ('US-IA','Check the four private instruction routes and dual enrolment before assigning evaluations.'),
 ('US-ID','Verify the applicable instructional period and avoid importing public virtual enrolment.'),
 ('US-IL','Confirm subject equivalence and distinguish voluntary regional notification from withdrawal.'),
 ('US-IN','Check transfer credit, high school withdrawal and who can request attendance records.'),
 ('US-KS','Check registration updates and grade-specific time equivalence rather than a fixed universal quota.'),
 ('US-KY','Verify the notice recipient, attendance register, instructional time and required subjects.'),
 ('US-LA','Separate BESE approval and renewal evidence from nonpublic school reporting.'),
 ('US-MA','Check local approval conditions, alternatives to testing and limits on home visits.'),
 ('US-MD','Verify portfolio review frequency and supervision alternatives before importing district procedures.'),
 ('US-ME','Check initial and continuing notice recipients and permitted annual assessments.'),
 ('US-MI','Check combined exemptions and the effect of service requests on reporting.'),
 ('US-MN','Confirm instructor qualifications, grade and accreditation exceptions, testing and follow-up.'),
 ('US-MO','Check age cutoffs, school definition and nested core and location hours.'),
 ('US-MS','Confirm the current August filing deadline and an in-year transfer with the attendance officer.'),
 ('US-MT','Check grade bands, proficiency exceptions and county access to attendance records.'),
 ('US-NC','Verify instructor qualifications, testing, record custody and closure notice.'),
 ('US-ND','Verify supervision, qualification and assessment exceptions as well as relocation timing.'),
 ('US-NE','Verify age, subjects and hours before applying annual or late filing procedures.'),
 ('US-NH','Check repeal commencement and declaration triggers for public program participation.'),
 ('US-NJ','Verify equivalent provision and the two specific enrolment and withdrawal situations.'),
 ('US-NM','Check the first-year clock, renewal date and custody of waiver or health records.'),
 ('US-NV','Check overlapping withdrawal, residency and address events and the prior-notice requirement.'),
 ('US-NY','Verify grade-specific assessment alternatives, accelerated starts and probation rules.'),
 ('US-OH','Check subject coverage as well as district notice and acknowledgement.'),
 ('US-OK','Separate departmental recommendations from compulsory duties and check equivalence.'),
 ('US-OR','Verify testing grace periods, sport participation and alternative assessment for disability.'),
 ('US-PA','Check evaluator qualifications, special education approval and portfolio deadlines.'),
 ('US-RI','Review local approval and appeal procedures, assessment choices and attendance equivalence.'),
 ('US-SC','Verify each association route separately from district approval and testing.'),
 ('US-SD','Check transition filings, instruction requirements and proof of notification.'),
 ('US-TN','Distinguish independent testing grades from school-managed reporting and verify proctor eligibility.'),
 ('US-TX','Verify the five goals, genuine instruction, withdrawal and district enquiries separately from re-entry.'),
 ('US-UT','Confirm the initial notice and district receipt rules after transfers.'),
 ('US-VA','Check instructor eligibility, annual evidence options, age exceptions and remediation.'),
 ('US-VT','Verify disability evidence, signatures and the distinction between retaining and submitting assessments.'),
 ('US-WA','Check annual declaration, instructor qualification, hours, assessment and transfer records.'),
 ('US-WI','Reconcile PI-1206 filing dates, school-year criteria, instructional hours and changes of district.'),
 ('US-WV','Reconcile legislative formats and check retained assessments versus submitted grade reports.'),
 ('US-WY','Verify curriculum requirements after the filing repeal and distinguish scholarship participation.')
$$;
create or replace function authority_enrolment_private.regulatory_register(org uuid) returns jsonb
language sql stable set search_path='' as $$
 with library as materialized (
  select b,b->>'jurisdiction' region from jsonb_array_elements(authority_enrolment_private.coverage(org)) b
 ), packs as materialized (
  select l.*,q.focus,p.revision,p.rules,p.zone,p.valid_from,p.valid_until,
    (now() at time zone coalesce(p.zone,'UTC'))::date day_at,
    authority_enrolment_private.config_options(p.rules) opts,
    authority_enrolment_private.config_baseline(org,l.region,p.revision) config
  from library l left join authority_enrolment_private.review_focus() q using(region)
  left join authority_enrolment_private.preview_packs p on p.profile=l.region and p.revision=1
 ), sources as (
 select p.region, s->>'source_id' id, (s->>'version')::int version,s->>'title' title,s->>'url' url,
 s->>'status' role,s->>'review_state' state,s->>'effective_from' starts,s->>'effective_to' ends,
 s->>'review_due' due, h.observed,h.detail,h.outcome, base.run_id anchor,
 case when h.observed is null then 'Pending' when h.outcome='failed' then 'Failed'
   when h.observed<now()-interval '30 hours' then 'Stale' else 'Current' end health,
 exists(select from authority_enrolment_private.watch_log w
   where w.jurisdiction=p.region and w.source_id=s->>'source_id' and w.version=(s->>'version')::int and w.outcome='changed'
   and not exists(select from authority_enrolment_private.watch_reviews v where v.authority_id=org and v.run_id=w.run_id
    and v.jurisdiction=w.jurisdiction and v.source_id=w.source_id and v.version=w.version)) changed
 from packs p cross join lateral jsonb_array_elements(authority_enrolment_private.source_context(org,p.region,p.revision,p.day_at)) s
 left join lateral (select * from authority_enrolment_private.watch_log
   where jurisdiction=p.region and source_id=s->>'source_id' and version=(s->>'version')::int order by run_id desc limit 1) h on true
 left join lateral (select run_id from authority_enrolment_private.watch_log
   where jurisdiction=p.region and source_id=s->>'source_id' and version=(s->>'version')::int and outcome in ('changed','baseline')
   order by run_id desc limit 1) base on true
 ), summary as (
 select region,jsonb_agg(to_jsonb(s)-'region' order by id) refs,
 jsonb_agg(jsonb_build_array(id,version,anchor,state,changed,health) order by id) versions,
 count(*) filter(where health<>'Current') failures,
 count(*) filter(where role='reference' and starts is null) undated,
 bool_or(changed or state in ('expired','retired','due','flagged','amended','future') or due::date<=current_date) stale,
 count(*) filter(where role='reference') cited
 from sources s group by region
 ), stats as (
 select p.region,count(*) total,count(*) filter(where r->>'mode'='local') discretionary,
 count(*) filter(where r ? 'when') conditional,count(*) filter(where r ? 'choices') alternatives,
 count(*) filter(where r->>'mode'='safeguard') protections,
 count(*) filter(where authority_enrolment_private.baseline_rule(p.region,r,false)->>'topic'='unclassified') unmapped,
 count(*) filter(where (p.opts ? (r->>'id')) is distinct from (r->>'mode'='local')
   or (r->>'mode'='local' and r->>'owner' not in ('officer','registrar','authority'))
   or (r->>'mode'<>'local' and (p.config->'settings') ? (r->>'id'))) violations
 from packs p cross join lateral jsonb_array_elements(p.rules) r group by p.region
 ), checks as (
 select p.*,s.refs,s.failures,s.undated,t.total,t.conditional,t.discretionary,t.alternatives,t.unmapped,t.violations,
 array_remove(array[
 case when p.focus is null or p.rules is null or coalesce(t.protections,0)=0 or coalesce(s.cited,0)=0
    or p.day_at not between p.valid_from and p.valid_until then 'Missing or inactive framework' end,
 case when t.violations>0 or t.unmapped>0 then 'Rule classification or permissions' end,
 case when (case p.region
   when 'AU-TAS' then not (p.rules @> '[{"id": "renewal"}, {"id": "entry"}, {"id": "program"}, {"id": "hep_needs"}, {"id": "hep_research"}, {"id": "hep_pedagogy"}, {"id": "hep_wellbeing"}, {"id": "hep_relationships"}, {"id": "hep_literacy"}, {"id": "hep_numeracy"}, {"id": "hep_breadth"}, {"id": "hep_future"}, {"id": "hep_evaluation"}, {"id": "summary_renew"}, {"id": "summary_return"}, {"id": "part"}, {"id": "interim"}, {"id": "visit"}, {"id": "assessment"}, {"id": "decision"}, {"id": "monitor"}, {"id": "response"}, {"id": "transition"}, {"id": "entry_consent"}, {"id": "hours"}]'::jsonb) or not (s.refs @> '[{"id": "AU-TAS-P1-STANDARDS-KB"}, {"id": "AU-TAS-P1-ACT-KB"}]'::jsonb)
   when 'AU-QLD' then not (p.rules @> '[{"id": "eligibility"}, {"id": "dual"}, {"id": "entry"}, {"id": "plan"}, {"id": "pending"}, {"id": "decision"}, {"id": "conditions"}, {"id": "temporary"}, {"id": "end"}, {"id": "no_report"}, {"id": "no_plan"}, {"id": "progress"}, {"id": "next_program"}, {"id": "final_report"}, {"id": "template"}, {"id": "final_template"}, {"id": "surrender"}, {"id": "address"}]'::jsonb) or not (s.refs @> '[{"id": "AU-QLD-P1-ACT-KB"}]'::jsonb)
   when 'AU-VIC' then not (p.rules @> '[{"id": "area"}, {"id": "review"}, {"id": "review_meeting"}, {"id": "year_start"}, {"id": "information"}, {"id": "review_notice"}, {"id": "entry"}, {"id": "orders"}, {"id": "plan"}, {"id": "areas"}, {"id": "exemption"}, {"id": "wait"}, {"id": "extra"}, {"id": "decision"}, {"id": "delivery"}, {"id": "annual"}, {"id": "change"}, {"id": "stop"}, {"id": "prescribe"}]'::jsonb) or not (s.refs @> '[{"id": "AU-VIC-P1-ENTRY-KB"}, {"id": "AU-VIC-P1-REGS-KB"}]'::jsonb)
   when 'US-TX' then not (p.rules @> '[{"id": "agency"}, {"id": "planning"}, {"id": "samples"}, {"id": "genuine"}, {"id": "reading"}, {"id": "spelling"}, {"id": "grammar"}, {"id": "math"}, {"id": "citizenship"}, {"id": "withdraw"}, {"id": "release"}, {"id": "inspection"}, {"id": "assurance"}, {"id": "annual"}, {"id": "placement"}, {"id": "transfer"}]'::jsonb) or not (s.refs @> '[{"id": "US-TX-P1-DISTRICT-KB"}]'::jsonb)
   else false end) then 'Incomplete rule coverage' end,
 case when s.stale then 'Source change or date review' end,
 case when p.b->>'confidence' in ('Question raised','Review due','Recheck edit') or (p.b->>'revisit')::date<=current_date then 'Research review due' end,
 case when p.region='US-CT' and p.day_at>=date '2027-07-01' then 'Verify Connecticut transition' end
 ],null) holds,
 encode(sha256(convert_to(jsonb_build_array(p.region,p.revision,p.rules,p.focus,p.config,
 p.b->'edition',p.b->'seq',p.b->'confidence',s.versions,
 (select max(seq) from authority_enrolment_private.change_events where authority_id=org and profile=p.region),
 case when p.region='US-CT' then array[p.day_at>=date '2027-07-01',p.day_at>=date '2028-07-01'] end)::text,'UTF8')),'hex') stamp
 from packs p left join summary s using(region) left join stats t using(region)
 ), audited as (
 select c.*,a.seq,a.decision,a.note,a.recorded,a.reviewer,
 coalesce(a.stamp=c.stamp and coalesce((a.evidence->>'first_at')::timestamptz,a.recorded)>now()-case when c.failures>0 then interval '30 days' else interval '90 days' end,false) fresh,
 case when a.decision='confirm' then a.evidence->'prior' end prior
 from checks c left join lateral (select * from authority_enrolment_private.regulatory_reviews
 where authority_id=org and region=c.region order by seq desc limit 1) a on true
 )
 select coalesce(jsonb_agg(b||jsonb_build_object('audit',jsonb_build_object(
 'milestones',case when region='US-CT' then jsonb_build_array(
  jsonb_build_object('date','2027-07-01','label','PA 26-37 §1 · Public school withdrawal','active',day_at>=date '2027-07-01'),
  jsonb_build_object('date','2028-07-01','label','PA 26-37 §1 · Covered annual intent forms','active',day_at>=date '2028-07-01'))
  when b->>'commencement' is not null then jsonb_build_array(jsonb_build_object('date',b->>'commencement',
   'label','Research edition transition','active',day_at>=(b->>'commencement')::date)) else '[]'::jsonb end,
 'enforceable',false,'focus',focus,'revision',revision,'refs',coalesce(refs,'[]'),'failures',coalesce(failures,0),
 'undated',undated,'total',total,'local',discretionary,'conditional',conditional,'alternatives',alternatives,
 'unmapped',unmapped,'violations',violations,'holds',holds,'stamp',stamp,'seq',coalesce(seq,0),'decision',decision,
 'note',note,'prior',prior,'recorded',recorded,'fresh',fresh,'own',coalesce(reviewer=auth.uid(),false),
 'stage',case when cardinality(holds)>0 or decision='gap' then 'Investigate'
  when not fresh and seq is not null then 'Recheck'
  when decision='review' then 'Second review'
  when decision='confirm' then 'Peer reviewed'
  when failures>0 then 'Manual review' else 'Review due' end
 )) order by b->>'country',b->>'name'),'[]') from audited
$$;
