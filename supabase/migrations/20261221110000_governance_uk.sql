-- 4.8N.2 UK elective home education previews. Availability dates are not commencement dates.
-- No authority mapping, activation or change to a stored decision.
create or replace function authority_enrolment_private.valid_rule_facts(f jsonb) returns boolean
language plpgsql immutable set search_path='' as $$
declare k text; v jsonb;
begin
 if jsonb_typeof(f) is distinct from 'object' then return false;end if;
 for k,v in select * from jsonb_each(f) loop
  if k in ('grade','age') then
   if jsonb_typeof(v)<>'number' or v::text !~ '^[0-9]{1,2}$' or v::int>(case when k='grade' then 13 else 25 end) then return false;end if;
  elsif k in ('continuing','selected','special_school','nsw_prior','wa_leaver','wa_new_year','nt_request','nt_change','nt_senior','attendance_order','sc_withdrawal','welsh_placement','welsh_roll','welsh_aln','ni_on_roll','ni_statement','act_request','previous_school','district_service','approved_exemption') then
   if jsonb_typeof(v)<>'boolean' then return false;end if;
  else return false;end if;
 end loop;
 return true;
end $$;
insert into authority_enrolment_private.legal_sources(jurisdiction,source_id,version,previous_version,title,kind,scope_note,status,url,researched_on,review_due,amendment)
select jurisdiction,source_id,2,1,title,kind,scope_note,'reference',case when jurisdiction='GB-SCT' then 'https://www.gov.scot/publications/home-education-guidance-2/pages/3/' else url end,'2026-12-21','2027-03-21',
 'UK preview source review. No change of law inferred.'
from authority_enrolment_private.legal_sources where version=1 and source_id in ('GB-SCT-KB','GB-WLS-KB','GB-NIR-KB');
insert into authority_enrolment_private.knowledge_editions
select jurisdiction,2,source_id,2,topic,title,summary,transition_note,commencement,'2026-12-21','2027-03-21'
from authority_enrolment_private.knowledge_editions where edition=1 and source_id in ('GB-SCT-KB','GB-WLS-KB','GB-NIR-KB');
insert into authority_enrolment_private.legal_sources(jurisdiction,source_id,version,title,kind,scope_note,status,url,researched_on,review_due) values
 ('GB-SCT','GB-SCT-CONTACT-KB',1,'Scottish home education guidance, section 4','guidance','Contact, suitability and evidence','reference','https://www.gov.scot/publications/home-education-guidance-2/pages/4/','2026-12-21','2027-03-21'),
 ('GB-NIR','GB-NIR-DE-KB',1,'Department of Education, elective home education','guidance','Article 45 parental responsibility','reference','https://www.education-ni.gov.uk/articles/elective-home-education','2026-12-21','2027-03-21'),
 ('GB-WLS','GB-WLS-REFORM-KB',1,'Children’s Wellbeing and Schools Act 2026 in Wales','guidance','Check commencement and regulations before any change to withdrawal or registration','watch','https://www.gov.wales/childrens-wellbeing-and-schools-act-2026-and-elective-home-education-html','2026-12-21','2027-03-21');

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Compulsory age home education','Europe/London','2026-12-21','2028-12-31',l.title,l.url,$rules$[
 {"id": "access", "module": "records", "label": "Restrict access to authorised records", "basis": "MyLearna platform policy", "owner": "platform", "mode": "safeguard"},
 {"id": "suitable", "module": "suitability", "label": "Provide efficient, suitable education", "basis": "For a child of compulsory school age, adapt provision to age, ability and aptitude. Consider additional support needs.", "owner": "family", "mode": "required"},
 {"id": "consent", "module": "eligibility", "label": "Obtain local authority consent before withdrawal", "basis": "Section 35 applies to withdrawal from a public school in this authority area. Consent must not be unreasonably withheld. Check exceptions and write to the council well in advance.", "owner": "family", "mode": "required", "when": {"sc_withdrawal": true}},
 {"id": "notify", "module": "correspondence", "label": "You may tell the council about your plans", "basis": "No consent route for independent schooling, no public attendance in this area, school closure or after primary before starting secondary. Notification is voluntary here.", "owner": "family", "mode": "optional", "when": {"sc_withdrawal": false}},
 {"id": "decision", "module": "registration", "label": "Aim to decide within six weeks", "basis": "Guidance target for the authority. Explain any delay and give an expected decision date. Silence does not grant consent.", "owner": "authority", "mode": "local", "when": {"sc_withdrawal": true}},
 {"id": "reason", "module": "eligibility", "label": "Make reasons for withdrawal a condition of consent", "basis": "Focus on the proposed education. Parents need not justify their choice.", "owner": "authority", "mode": "prohibited"},
 {"id": "contact", "module": "visits", "label": "Offer annual contact in an agreed format", "basis": "Section 4 recommends contact. Annual contact is voluntary and a home visit is not a standard condition.", "owner": "officer", "mode": "local"}
]$rules$::jsonb
from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
where j.code='GB-SCT' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Compulsory age home education','Europe/London','2026-12-21','2028-12-31',l.title,l.url,$rules$[
 {"id": "access", "module": "records", "label": "Restrict access to authorised records", "basis": "MyLearna platform policy", "owner": "platform", "mode": "safeguard"},
 {"id": "suitable", "module": "suitability", "label": "Provide efficient, suitable full-time education", "basis": "For a child of compulsory school age, adapt provision to age, ability and aptitude. Include special educational needs.", "owner": "family", "mode": "required"},
 {"id": "notice", "module": "correspondence", "label": "Write to the school about full withdrawal", "basis": "Give written notice of home education. Check any attendance order separately. A council-arranged special school place requires additional consent.", "owner": "family", "mode": "required", "when": {"welsh_roll": true}},
 {"id": "consent", "module": "eligibility", "label": "Confirm council consent before removal from the special school roll", "basis": "For a local authority special school arrangement, the school must wait for local authority agreement before removal.", "owner": "family", "mode": "required", "when": {"welsh_placement": true, "welsh_roll": true}},
 {"id": "school_return", "module": "records", "label": "Check receipt of the school return", "basis": "The school sends the name and address to the authority within ten school days following removal. Verify the removal date and school calendar separately.", "owner": "authority", "mode": "required", "when": {"welsh_roll": true}},
 {"id": "aln", "module": "adjustments", "label": "Determine additional learning needs and arrange provision", "basis": "For a child within the authority’s remit who is not looked after, decide whether ALN exist. If confirmed, prepare and maintain an individual development plan and secure additional learning provision.", "owner": "authority", "mode": "required", "when": {"welsh_aln": true}},
 {"id": "curriculum", "module": "curriculum", "label": "Mandate Curriculum for Wales for elective home education", "basis": "Assess suitability without prescribing the school curriculum.", "owner": "authority", "mode": "prohibited"}
]$rules$::jsonb
from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
where j.code='GB-WLS' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Compulsory age home education','Europe/London','2026-12-21','2028-12-31',l.title,l.url,$rules$[
 {"id": "access", "module": "records", "label": "Restrict access to authorised records", "basis": "MyLearna platform policy", "owner": "platform", "mode": "safeguard"},
 {"id": "suitable", "module": "suitability", "label": "Provide efficient, suitable full-time education under Article 45", "basis": "For a child of compulsory school age, adapt provision to age, ability and aptitude. Include special educational needs.", "owner": "family", "mode": "required"},
 {"id": "letter", "module": "correspondence", "label": "Notify the principal in writing of deregistration", "basis": "For a child leaving school for elective home education, keep a copy of the letter. The school handles its own attendance form.", "owner": "family", "mode": "required", "when": {"ni_on_roll": true}},
 {"id": "sa1", "module": "records", "label": "Record the school’s SA1 and parental letter", "basis": "Education Authority process for a move from school. Do not ask the family to complete the school attendance form.", "owner": "authority", "mode": "required", "when": {"ni_on_roll": true}},
 {"id": "support", "module": "correspondence", "label": "Request Education Authority support if useful", "basis": "Support is available even if the child has never been registered at school.", "owner": "family", "mode": "optional"},
 {"id": "statement", "module": "adjustments", "label": "Refer a current SEN statement to the Education Authority", "basis": "Review continuing responsibilities with the SEN team, including age and provision. A statement alone does not resolve the withdrawal process.", "owner": "officer", "mode": "required", "when": {"ni_statement": true}}
]$rules$::jsonb
from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
where j.code='GB-NIR' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.framework_sources
select jurisdiction,1,source_id,version from authority_enrolment_private.legal_sources
 where (source_id in ('GB-SCT-KB','GB-NIR-KB','GB-WLS-KB') and version=2)
 or (source_id in ('GB-SCT-CONTACT-KB','GB-NIR-DE-KB','GB-WLS-REFORM-KB') and version=1);

-- Preserve the immutable English pack and snapshot foreign keys.
create view authority_enrolment_private.preview_packs with (security_invoker=true) as
 select profile,revision,jurisdiction,pathway,zone,valid_from,valid_until,source,source_url,
 case when profile='GB-ENG' and revision=1 then rules||$rules$[
 {"id": "order", "module": "eligibility", "label": "Obtain council permission for a school attendance order", "basis": "If attending under an order, secure council permission before home education. This check is separate from school type.", "owner": "family", "mode": "required", "when": {"attendance_order": true}},
 {"id": "mainstream", "module": "adjustments", "label": "Require consent solely for a mainstream EHC plan", "basis": "An education, health and care plan alone does not trigger special school consent. Check orders separately.", "owner": "authority", "mode": "prohibited", "when": {"special_school": false}},
 {"id": "enquiry", "module": "suitability", "label": "Consider an informal suitability enquiry", "basis": "The council can enquire about provision. A part-time attendance arrangement requires school agreement.", "owner": "officer", "mode": "local"}
]$rules$::jsonb else rules end rules
 from authority_enrolment_private.rule_packs;
revoke all on authority_enrolment_private.preview_packs from public,anon,authenticated,service_role;
create temporary table uk_validation (like authority_enrolment_private.rule_packs) on commit drop;
create trigger validate_uk before insert on uk_validation for each row execute function authority_enrolment_private.validate_pack();
insert into uk_validation select * from authority_enrolment_private.preview_packs where profile like 'GB-%';
do $$begin if (select count(*) from uk_validation)<>4 then raise exception 'Incomplete UK profiles';end if;end $$;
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
 if p_profile='GB-ENG' and p_day<date '2026-12-21' then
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
    -- Calendar deadlines are not fixed 90-day periods. A due-only rule has no inferred opening.
    case w->>'calculation'
     when 'three_months_before' then opens:=null;due:=(base-interval '3 months')::date;
     when 'three_months_after' then due:=(base+interval '3 months')::date;
     when 'last_february_friday' then
      opens:=null;due:=make_date(extract(year from base)::int,3,1)-1;
      due:=due-((extract(isodow from due)::int+2)%7);
     else null;
    end case;
    if p_day<opens then status:='upcoming';reason:='The window has not opened.';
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
create or replace function authority_enrolment_private.harmonise(org uuid,scenario jsonb) returns jsonb
language plpgsql stable set search_path='' as $$
declare facts jsonb:=coalesce(scenario->'facts','{}'::jsonb); p authority_enrolment_private.rule_packs;
 mapped text; local_config jsonb; context_facts jsonb; anchors jsonb; flags jsonb; day_at date;
 result jsonb; entries jsonb:='[]'::jsonb; refs jsonb; profiles jsonb:='[]'::jsonb;
 full_period boolean; matrix jsonb; compare jsonb; alerts jsonb; bench jsonb; regions jsonb;
begin
 if jsonb_typeof(scenario) is distinct from 'object' or octet_length(scenario::text)>2048
  or scenario-array['facts','expiry','fullYear','profiles','registration','departure','school_year','change_date','request']<>'{}'::jsonb
  or not authority_enrolment_private.valid_rule_facts(facts)
  or facts-array['grade','continuing','selected','special_school','approved_exemption','nsw_prior','wa_leaver','wa_new_year','nt_request','nt_change','nt_senior','attendance_order','sc_withdrawal','welsh_placement','welsh_roll','welsh_aln','ni_on_roll','ni_statement','act_request']<>'{}'::jsonb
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
    where exists(select from jsonb_array_elements(p.rules) r where r#>>'{window,anchor}'=k);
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
 elsif pack.profile='US-NY' then question:='grade';choices:='[1,2,3,4,5,6,7,8,9,10,11,12]';
 end if;
 editions:=authority_enrolment_private.guidance_editions(org,map_no,pack.profile,pack.revision,day_at,(select (claimed_at at time zone pack.zone)::date from authority_enrolment_private.general_enrolments where id=eid));
 for choice in select value from jsonb_array_elements('[null]'::jsonb||choices) loop
  evaluation:=authority_enrolment_private.evaluate_pack(pack.profile,pack.revision,day_at,
   jsonb_build_object('facts',case when choice='null'::jsonb then '{}'::jsonb else jsonb_build_object(question,choice) end,
    'local',flags,'dates',anchors));
  variants:=variants||jsonb_build_object(coalesce(choice#>>'{}','default'),(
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
    'edition',editions->(r->>'id'),'label',r->>'label','status',r->>'status','basis',r->>'basis',
    'opens',r->'opens','due',r->'due','missing',r->'missing')),'[]')
   from jsonb_array_elements(evaluation->'items') r where r->>'owner'='family' and r->>'status'<>'outside'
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
create or replace function authority_enrolment_private.config_baseline(org uuid,region text,rev integer)
returns jsonb language sql stable set search_path='' as $$
 with mapping as (select seq,jurisdiction from authority_enrolment_private.legislative_events
   where authority_id=org and operation in ('map','clear') order by seq desc limit 1)
 select jsonb_build_object('mapping',m.seq,'profile',region,'revision',rev,'options',o.labels,
   'version',coalesce(e.seq,0),'settings',(select jsonb_object_agg(k,false) from jsonb_object_keys(o.labels) k)
    ||coalesce(e.details->'settings','{}'::jsonb))
 from mapping m join authority_enrolment_private.preview_packs p on p.profile=m.jurisdiction
 cross join lateral (select authority_enrolment_private.config_options(p.rules) labels) o
 left join lateral (select seq,details from authority_enrolment_private.config_events
  where authority_id=org and mapping=m.seq and profile=region and revision=rev and operation='approve'
  order by seq desc limit 1) e on true
 where p.profile=region and p.revision=rev and (now() at time zone p.zone)::date between p.valid_from and p.valid_until
$$;
create or replace function public.authority_configuration(p_authority_id uuid,p_command text default 'read',p_data jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 org uuid:=p_authority_id; me uuid:=auth.uid(); reg boolean; mapped integer; region text;
 pack authority_enrolment_private.rule_packs; base jsonb; token jsonb; n integer; leg integer;
 allowed text[]; reason_text text:=btrim(p_data->>'reason'); member uuid; option_key text;
 until_at timestamptz; days integer; payload jsonb:='{}'; ref integer; prior_version integer;
 candidate jsonb; delta jsonb; draft authority_enrolment_private.config_events; grant_ids jsonb;
 revisions jsonb; pending jsonb; staff_list jsonb; grants jsonb; audit jsonb;
begin
 if p_command is null or p_command not in ('read','grant','revoke','preview','propose','approve','reject')
  or jsonb_typeof(p_data) is distinct from 'object' or octet_length(p_data::text)>24000
  then raise invalid_parameter_value;end if;
 if p_command<>'read' then
  perform pg_advisory_xact_lock(hashtextextended('staff:'||org::text,0));
  perform pg_advisory_xact_lock(hashtextextended('legislation:'||org::text,0));
 end if;
 perform authority_enrolment_private.require_admin(org);
 select is_registrar into reg from authority_enrolment_private.staff where authority_id=org and user_id=me and active;
 if reg is null then raise insufficient_privilege;end if;
 select seq,jurisdiction into mapped,region from authority_enrolment_private.legislative_events
 where authority_id=org and operation in ('map','clear') order by seq desc limit 1;
 select * into pack from authority_enrolment_private.preview_packs
 where profile=region and (now() at time zone zone)::date between valid_from and valid_until;
 if not found then
  if p_command='read' then return jsonb_build_object('state','unmapped','registrar',reg);end if;
  raise exception using errcode='PT409';
 end if;
 base:=authority_enrolment_private.config_baseline(org,region,pack.revision);
 select coalesce(max(seq),0) into n from authority_enrolment_private.config_events where authority_id=org;
 select max(seq) into leg from authority_enrolment_private.legislative_events where authority_id=org;
 token:=jsonb_build_object('seq',n,'mapping',mapped,'legislation',leg,'revision',pack.revision);
 select coalesce(jsonb_object_agg(setting,seq),'{}') into grant_ids from authority_enrolment_private.config_grants
 where authority_id=org and mapping=mapped and revision=pack.revision and target=me;
 select array(select jsonb_object_keys(case when reg then base->'options' else grant_ids end)) into allowed;
 if not reg and cardinality(allowed)=0 then
  if p_command='read' then return jsonb_build_object('state','restricted');end if;
  raise insufficient_privilege;
 end if;
 if p_command='read' then
  if reg then
   select coalesce(jsonb_agg(jsonb_build_object('id',u.id,'email',u.email) order by u.email),'[]') into staff_list
   from authority_enrolment_private.staff s join auth.users u on u.id=s.user_id
   where s.authority_id=org and s.active and not s.is_registrar and u.email_confirmed_at is not null
    and (u.banned_until is null or u.banned_until<=now());
   select coalesce(jsonb_agg(jsonb_build_object('target',target,'setting',setting,'expires',expires) order by seq desc),'[]')
    into grants from authority_enrolment_private.config_grants where authority_id=org and mapping=mapped and revision=pack.revision;
   select coalesce(jsonb_agg(to_jsonb(a) order by seq desc),'[]') into audit from
    (select seq,actor,reason,operation,recorded_at,profile,revision,mapping,target,setting,proposal,expires,details
     from authority_enrolment_private.config_events where authority_id=org order by seq desc limit 100) a;
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('seq',seq,'settings',details->'settings','at',recorded_at) order by seq desc),'[]')
   into revisions from authority_enrolment_private.config_events
   where authority_id=org and mapping=mapped and revision=pack.revision and operation='approve';
  select coalesce(jsonb_agg(jsonb_build_object('seq',d.seq,'mine',d.actor=me,'reason',d.reason,'delta',d.details->'delta',
   'restore',d.details->'restore','stale',d.details->>'base'<>base->>'version' or (d.details->>'legislation')::integer<>leg
     or (d.details->>'staff_version')::bigint<>authority_enrolment_private.config_staff_version(org,d.actor)
     or (not (d.details->>'registrar')::boolean and exists(
      select from jsonb_object_keys(d.details->'delta') k where not exists(
       select from authority_enrolment_private.config_grants g where g.authority_id=org and g.mapping=mapped
        and g.revision=pack.revision and g.target=d.actor and g.setting=k and g.seq=(d.details->'grants'->>k)::int)))) order by d.seq desc),'[]')
  into pending from authority_enrolment_private.config_events d
  where d.authority_id=org and d.mapping=mapped and d.revision=pack.revision and d.operation='propose'
   and (reg or d.actor=me) and not exists(select from authority_enrolment_private.config_events x where x.authority_id=org and x.proposal=d.seq);
  return base||jsonb_build_object('state','ready','token',token,'registrar',reg,'allowed',allowed,'staff',staff_list,
   'grants',grants,'pending',pending,'revisions',revisions,'audit',audit,
   'protected',(select count(*) from jsonb_array_elements(pack.rules) r where r->>'mode'<>'local'));
 end if;
 if p_data->'token' is distinct from token then raise exception using errcode='PT409';end if;
 if p_command<>'preview' and (reason_text is null or jsonb_typeof(p_data->'reason')<>'string'
   or length(reason_text) not between 8 and 500 or reason_text!~'[^[:space:]]') then raise invalid_parameter_value;end if;
 if p_command in ('grant','revoke') then
  if not reg then raise insufficient_privilege;end if;
  member:=(p_data->>'target')::uuid;option_key:=p_data->>'setting';
  if member is null or member=me or option_key is null or not (base->'options' ? option_key)
   then raise insufficient_privilege;end if;
  if p_command='grant' then
   days:=(p_data->>'days')::integer;
   if days is null or days not between 1 and 90 then raise invalid_parameter_value;end if;
   perform 1 from authority_enrolment_private.staff s join auth.users u on u.id=s.user_id
    where s.authority_id=org and s.user_id=member and s.active and not s.is_registrar
    and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<=now()) for share of s,u;
   if not found then raise insufficient_privilege;end if;
   until_at:=clock_timestamp()+make_interval(days=>days);
   payload:=jsonb_build_object('staff_version',authority_enrolment_private.config_staff_version(org,member));
  end if;
 elsif p_command in ('preview','propose') then
  if p_data->>'restore' is not null then
   if not reg then raise insufficient_privilege;end if;
   prior_version:=(p_data->>'restore')::integer;
   if prior_version=0 then
    select jsonb_object_agg(k,false) into candidate from jsonb_object_keys(base->'options') k;
   else
    select details->'settings' into candidate from authority_enrolment_private.config_events
    where authority_id=org and mapping=mapped and revision=pack.revision and operation='approve' and seq=prior_version;
   end if;
  else candidate:=p_data->'settings';end if;
  delta:=authority_enrolment_private.config_diff(base->'options',base->'settings',candidate,allowed);
  if delta='{}' then raise invalid_parameter_value;end if;
  payload:=jsonb_build_object('settings',candidate,'delta',delta,'restore',prior_version,'base',base->'version',
    'legislation',leg,'staff_version',authority_enrolment_private.config_staff_version(org,me),
    'registrar',reg,'grants',grant_ids,'case_writes',0,'notices',0);
  if p_command='preview' then
   return jsonb_build_object('delta',delta,'restore',prior_version,'case_writes',0,'notices',0,
    'enabled_before',(select count(*) from jsonb_each(base->'settings') where value='true'::jsonb),
    'enabled_after',(select count(*) from jsonb_each(candidate) where value='true'::jsonb));
  end if;
  if p_data->'delta' is distinct from delta then raise exception using errcode='PT409';end if;
 else
  if not reg then raise insufficient_privilege;end if;
  ref:=(p_data->>'proposal')::integer;
  select * into draft from authority_enrolment_private.config_events where authority_id=org and seq=ref
   and mapping=mapped and revision=pack.revision and operation='propose';
  if not found or exists(select from authority_enrolment_private.config_events where authority_id=org and proposal=ref)
  then raise exception using errcode='PT409';end if;
  if p_command='approve' then
   if draft.actor=me then raise insufficient_privilege;end if;
   perform 1 from authority_enrolment_private.staff s join auth.users u on u.id=s.user_id
    where s.authority_id=org and s.user_id=draft.actor and s.active and s.is_registrar=(draft.details->>'registrar')::boolean
    and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<=now()) for share of s,u;
   if not found or draft.details->'base' is distinct from base->'version'
    or (draft.details->>'legislation')::integer<>leg
    or (draft.details->>'staff_version')::bigint<>authority_enrolment_private.config_staff_version(org,draft.actor)
   then raise exception using errcode='PT409';end if;
   if not (draft.details->>'registrar')::boolean then
    select array(select setting from authority_enrolment_private.config_grants
     where authority_id=org and mapping=mapped and revision=pack.revision and target=draft.actor
     and seq=(draft.details->'grants'->>setting)::integer) into allowed;
   end if;
   delta:=authority_enrolment_private.config_diff(base->'options',base->'settings',draft.details->'settings',allowed);
   if delta is distinct from draft.details->'delta' then raise exception using errcode='PT409';end if;
   payload:=draft.details;
  end if;
 end if;
 insert into authority_enrolment_private.config_events(authority_id,seq,mapping,profile,revision,actor,operation,reason,
  target,setting,expires,proposal,details)
 values(org,n+1,mapped,region,pack.revision,me,p_command,reason_text,member,option_key,until_at,ref,payload);
 return jsonb_build_object('seq',n+1);
end $$;
create or replace function public.authority_rule_preview(p_authority_id uuid,p_command text default 'catalogue',
 p_profile text default null,p_revision integer default null,p_day date default null,p_inputs jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare output jsonb; saved uuid; stamp timestamptz; sources jsonb; needs_check boolean; config jsonb; defaults jsonb;
begin
 perform authority_enrolment_private.require_admin(p_authority_id);
 if not exists(select from authority_enrolment_private.staff where active and is_registrar
   and authority_id=p_authority_id and user_id=auth.uid()) then raise insufficient_privilege;end if;
 if p_command='catalogue' then
  return jsonb_build_object('directory',authority_enrolment_private.legislative_directory(p_authority_id),
   'profiles',(select jsonb_agg(to_jsonb(p)||jsonb_build_object('today',(now() at time zone p.zone)::date,
    'configuration',authority_enrolment_private.config_baseline(p_authority_id,p.profile,p.revision),
    'sources',authority_enrolment_private.source_context(p_authority_id,p.profile,p.revision,(now() at time zone p.zone)::date))
   order by profile,revision desc) from authority_enrolment_private.preview_packs p
   where p.profile='EXAMPLE' or exists(select from authority_enrolment_private.framework_sources f
    where f.jurisdiction=p.profile and f.revision=p.revision)),
   'history',(select coalesce(jsonb_agg(to_jsonb(h) order by recorded_at desc),'[]') from (
     select id,recorded_at,inputs,result from authority_enrolment_private.rule_snapshots
     where authority_id=p_authority_id order by recorded_at desc,id limit 10) h));
 end if;
 if p_command is null or p_command not in ('preview','save') then raise invalid_parameter_value;end if;
 config:=authority_enrolment_private.config_baseline(p_authority_id,p_profile,p_revision);
 if config is not null then
  select coalesce(jsonb_object_agg(key,value),'{}') into defaults from jsonb_each(config->'settings')
   where key not like 'staff.%';
  if jsonb_typeof(p_inputs) is distinct from 'object' or (p_inputs ? 'local' and jsonb_typeof(p_inputs->'local')<>'object')
   then raise invalid_parameter_value;end if;
  p_inputs:=p_inputs||jsonb_build_object('local',defaults||coalesce(p_inputs->'local','{}'));
 end if;
 output:=authority_enrolment_private.evaluate_pack(p_profile,p_revision,p_day,p_inputs);
 sources:=authority_enrolment_private.source_context(p_authority_id,p_profile,p_revision,p_day);
 if p_profile<>'EXAMPLE' and not exists(select from jsonb_array_elements(sources) s where s->>'status'='reference')
 then raise exception using errcode='PT409',message='No reference sources.';end if;
 needs_check:=exists(select from jsonb_array_elements(sources) s where s->>'review_state'<>'checked' or s->>'operation'='flag');
 output:=output||jsonb_build_object('configuration',config,'sources',sources,'enforceable',false,'source_review',needs_check,
   'review',needs_check or (output->>'review')::boolean);
 if p_command='save' then
  insert into authority_enrolment_private.rule_snapshots(authority_id,actor,profile,revision,evaluated_on,inputs,result)
   values(p_authority_id,auth.uid(),p_profile,p_revision,p_day,p_inputs,output) returning id,recorded_at into saved,stamp;
 end if;
 return jsonb_build_object('result',output,'saved',saved,'recorded_at',stamp);
end $$;
create or replace function authority_enrolment_private.capture_edition() returns trigger language plpgsql set search_path='' as $$
declare ctx record; local_day date; snapshot jsonb;
begin
 select e.authority_id,e.claimed_at,m.seq,p.* into ctx from authority_enrolment_private.general_enrolments e
 cross join lateral (select seq,jurisdiction from authority_enrolment_private.legislative_events
  where authority_id=e.authority_id and operation in ('map','clear') order by seq desc limit 1) m
 join authority_enrolment_private.preview_packs p on p.profile=m.jurisdiction and p.revision=1
 where e.id=new.enrolment_id and (now() at time zone p.zone)::date between p.valid_from and p.valid_until;
 if not found then return new;end if;
 local_day:=(now() at time zone ctx.zone)::date;
 snapshot:=jsonb_build_object('profile',ctx.profile,'revision',ctx.revision,'mapping',ctx.seq,'day',local_day,
 'rules',ctx.rules,'configuration',authority_enrolment_private.config_baseline(ctx.authority_id,ctx.profile,ctx.revision),
 'pathways',authority_enrolment_private.pathway_projection(new.enrolment_id,ctx.seq,ctx.profile,ctx.revision,local_day),
 'sources',authority_enrolment_private.source_context(ctx.authority_id,ctx.profile,ctx.revision,local_day),
 'guidance',authority_enrolment_private.guidance_editions(ctx.authority_id,ctx.seq,ctx.profile,ctx.revision,local_day,
 (ctx.claimed_at at time zone ctx.zone)::date));
 insert into authority_enrolment_private.decision_editions(enrolment_id,stream,event_no,edition)
 values(new.enrolment_id,tg_table_name,(to_jsonb(new)->>tg_argv[0])::bigint,snapshot);
 return new;
end $$;
create or replace function public.authority_changes(p_authority_id uuid,p_command text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 org uuid:=p_authority_id; directory jsonb; pack authority_enrolment_private.rule_packs; map_no int;
 day_at date; sources jsonb; rules jsonb; learners jsonb; src jsonb; n int; rid text; msg text;
 proposed authority_enrolment_private.change_events; first_day date; later_day date; words text; cite text;
begin
 perform authority_enrolment_private.require_admin(org);
 if not exists(select from authority_enrolment_private.staff where active and is_registrar
 and authority_id=org and user_id=auth.uid()) then raise insufficient_privilege;end if;
 if p_command is null or p_command not in ('list','propose','reject','approve','withdraw')
 or jsonb_typeof(p_data) is distinct from 'object' then raise invalid_parameter_value;end if;
 perform pg_advisory_xact_lock(hashtextextended('legislation:'||org::text,0));
 directory:=authority_enrolment_private.legislative_directory(org);
 select max(seq) into map_no from authority_enrolment_private.legislative_events where authority_id=org and operation in ('map','clear');
 select * into pack from authority_enrolment_private.preview_packs where profile=directory->>'mapped'
 and revision=1 and profile<>'EXAMPLE' and (now() at time zone zone)::date between valid_from and valid_until;
 if not found then
  if p_command='list' then return '{"mapped":false}'::jsonb;end if;
  raise insufficient_privilege;
 end if;
 day_at:=(now() at time zone pack.zone)::date;
 sources:=authority_enrolment_private.source_context(org,pack.profile,pack.revision,day_at);
 select coalesce(jsonb_agg(r),'[]') into rules from jsonb_array_elements(pack.rules) r
 where r->>'owner'='family' and r->>'mode' not in ('prohibited','safeguard')
 and not (pack.profile='AU-VIC' and r->>'id'='area');
 select coalesce(jsonb_agg(jsonb_build_object('id',e.id,'name',e.learner_label,
 'joined',(e.claimed_at at time zone pack.zone)::date) order by e.id),'[]') into learners
 from jsonb_to_recordset(public.authority_my_workspaces()->'managed_enrolments') m(id uuid,authority_id uuid,status text)
 join authority_enrolment_private.general_enrolments e on e.id=m.id and e.authority_id=m.authority_id
 where m.authority_id=org and m.status='active' and e.closed_at is null and e.claimed_at is not null;
 select coalesce(max(seq),0) into n from authority_enrolment_private.change_events where authority_id=org;
 if p_command<>'list' then
  if p_data->>'expected' is distinct from n::text or p_data->>'register' is distinct from directory->>'seq'
  or p_data->>'cohort' is distinct from md5(learners::text) then
   raise exception using errcode='PT409',message='Reload impact and sources';end if;
  msg:=trim(p_data->>'reason');
  if coalesce(length(msg),0) not between 8 and 800 then raise invalid_parameter_value;end if;
  if p_command='propose' then
   rid:=p_data->>'rule';words:=trim(p_data->>'wording');cite:=trim(p_data->>'citation');
   first_day:=(p_data->>'starts')::date;later_day:=coalesce(nullif(p_data->>'existing','')::date,first_day);
   select x into src from jsonb_array_elements(sources) x where x->>'source_id'=p_data->>'source'
    and x->>'status'='reference' and x->>'version'=p_data->>'version';
   if src is null or not exists(select from jsonb_array_elements(rules) r where r->>'id'=rid)
    or coalesce(length(words),0) not between 10 and 600 or coalesce(length(cite),0) not between 5 and 200
    or first_day is null or first_day<day_at or later_day<first_day or later_day>pack.valid_until
    or exists(select from (select distinct on(proposal) * from authority_enrolment_private.change_events
     where authority_id=org and mapping=map_no and rule_id=rid order by proposal,seq desc) h
     where action='propose' or (action='approve' and existing_from>=day_at))
    then raise invalid_parameter_value;end if;
   insert into authority_enrolment_private.change_events values(org,n+1,n+1,map_no,pack.profile,pack.revision,
    rid,p_command,auth.uid(),default,src,cite,words,msg,first_day,later_day,jsonb_array_length(learners));
  else
   select * into proposed from authority_enrolment_private.change_events
    where authority_id=org and mapping=map_no and proposal=(p_data->>'proposal')::int order by seq desc limit 1;
   if not found or proposed.revision<>pack.revision or
    (case when p_command='withdraw' then proposed.action<>'propose' and not (proposed.action='approve' and proposed.starts>day_at)
     else proposed.action<>'propose' or proposed.actor=auth.uid() end)
    then raise insufficient_privilege;end if;
   if p_command='approve' and (proposed.starts<day_at or not exists(select from jsonb_array_elements(sources) x
    where x->>'source_id'=proposed.source_record->>'source_id' and x->'version'=proposed.source_record->'version'
    and x->>'review_state'='checked' and x->>'status'='reference'
    and coalesce((x->>'effective_to')::date,pack.valid_until)>=proposed.existing_from))
    then raise invalid_parameter_value;end if;
   insert into authority_enrolment_private.change_events values(org,n+1,proposed.proposal,map_no,pack.profile,pack.revision,
    proposed.rule_id,p_command,auth.uid(),default,proposed.source_record,proposed.citation,proposed.wording,msg,
    proposed.starts,proposed.existing_from,jsonb_array_length(learners));
  end if;
  n:=n+1;
 end if;
 return jsonb_build_object('mapped',true,'profile',pack.profile,'zone',pack.zone,'day',day_at,'until',pack.valid_until,
  'expected',n,'register',directory->'seq','sources',sources,'rules',rules,'learners',learners,'cohort',md5(learners::text),
  'current',authority_enrolment_private.guidance_editions(org,map_no,pack.profile,pack.revision,day_at,null),
  'events',(select coalesce(jsonb_agg((to_jsonb(h)-'actor'-'authority_id')||jsonb_build_object('mine',actor=auth.uid(),
    'inScope',mapping=map_no) order by seq desc),'[]') from authority_enrolment_private.change_events h where authority_id=org),
  'history',(select coalesce(jsonb_agg(to_jsonb(d) order by captured desc),'[]') from
   (select * from authority_enrolment_private.decision_editions where enrolment_id=(p_data->>'learner')::uuid
   and exists(select from jsonb_array_elements(learners) l where l->>'id'=p_data->>'learner') order by captured desc limit 50) d));
end $$;
