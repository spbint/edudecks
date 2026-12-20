-- Research editions are never framework links. Preserve original citations and dated transition notes.
alter table authority_enrolment_private.jurisdictions drop constraint jurisdictions_kind_check;
alter table authority_enrolment_private.jurisdictions add constraint jurisdictions_kind_check
 check(kind in ('state','territory','nation','district'));
insert into authority_enrolment_private.jurisdictions values('US-DC','US','District of Columbia','district');

create table authority_enrolment_private.knowledge_editions(
 jurisdiction text not null, edition int not null check(edition>0), source_id text not null, version int not null,
 topic text not null, title text not null, summary text not null, transition_note text not null,
 commencement date, researched date not null, revisit date not null check(revisit>researched),
 primary key(jurisdiction,edition),
 foreign key(jurisdiction,source_id,version) references authority_enrolment_private.legal_sources
);
create table authority_enrolment_private.knowledge_reviews(
 authority_id uuid references authority_enrolment_private.organisations, jurisdiction text, edition int,
 seq int not null, actor uuid not null, recorded timestamptz not null default now(),
 finding text not null check(finding in ('checked','question')), reason text not null check(length(reason) between 8 and 800),
 source_run bigint, primary key(authority_id,jurisdiction,edition,seq),
 foreign key(jurisdiction,edition) references authority_enrolment_private.knowledge_editions
);
alter table authority_enrolment_private.knowledge_editions enable row level security;
alter table authority_enrolment_private.knowledge_reviews enable row level security;
revoke all on authority_enrolment_private.knowledge_editions,authority_enrolment_private.knowledge_reviews from public,anon,authenticated,service_role;
create trigger keep_knowledge before update or delete or truncate on authority_enrolment_private.knowledge_editions
 for each statement execute function authority_enrolment_private.reject_evidence_change();
create trigger keep_research before update or delete or truncate on authority_enrolment_private.knowledge_reviews
 for each statement execute function authority_enrolment_private.reject_evidence_change();

create temporary table coverage_seed(region text,source_id text,topic text,title text,summary text,transition_note text,starts date,url text,kind text) on commit drop;
insert into coverage_seed values
 ('AU-TAS','AU-TAS-1','Approval','Education Act 2016, section 67','Check the proposed home education program and its approval period. Review continuing applications against the existing expiry date.','Separate initial approval, renewal and any late application discretion.',null,null,'guidance'),
 ('AU-VIC','AU-VIC-3','Planning','VRQA learning plans','Record the intended learning approach and locations. Identify any learning area for which an exemption is sought.','Keep exemption applications separate from granted exemptions.',null,null,'guidance'),
 ('AU-NSW','AU-NSW-KB','Registration','Registration process','Use the Home Schooling Platform and determine who holds the registration.','A different applicant may need the initial route even for a previously registered child.',null,'https://www.nsw.gov.au/education-and-training/home-schooling/requirements-home-schooling/fact-sheets/how-to-apply','guidance'),
 ('AU-QLD','AU-QLD-5','Reporting','Reporting requirements','Prepare a written progress report each year against the individual registration due date.','Check the learner’s current reporting period before setting a reminder.',null,null,'guidance'),
 ('AU-SA','AU-SA-KB','Approval','Home education applications','Describe the education program, resources and opportunities for social interaction in the application.','Confirm the attendance exemption and its period separately.',null,'https://www.education.sa.gov.au/students/curriculum-and-learning/home-education','guidance'),
 ('AU-WA','AU-WA-KB','Registration','Registration and moderation','Track the registration certificate and assigned moderator for evaluation meetings.','Confirm the first evaluation arrangements with the moderator.',null,'https://www.education.wa.edu.au/en/register-for-home-education','guidance'),
 ('AU-ACT','AU-ACT-KB','Reporting','Home education reporting','Record learning progress and prepare the annual Home Education Report.','Check registration dates and whether a report is due for a partial year.',null,'https://www.act.gov.au/education-and-training/find-a-school-and-enrol/home-education-home-schooling','guidance'),
 ('AU-NT','AU-NT-KB','Registration','Territory Services application','Check the supporting material for the student and learning environment before applying.','Verify the current document list and avoid collecting extra personal material.',null,'https://service.nt.gov.au/services/education-training/apply-home-education','guidance'),
 ('GB-ENG','GB-ENG-6','Withdrawal','Educating your child at home','Check the school placement and council permission route for children with special educational needs in special schools.','Confirm the individual placement before applying a consent requirement.',null,null,'guidance'),
 ('GB-WLS','GB-WLS-KB','Instruction','Elective home education guidance','Review how provision delivers suitable, efficient full-time education for the child.','Check the current local authority guidance and school removal process.',null,'https://www.gov.wales/sites/default/files/publications/2023-10/elective-home-education-guidance-oct-2023.pdf#page=7','guidance'),
 ('GB-SCT','GB-SCT-KB','Withdrawal','Home education guidance, section 3','For withdrawal from a public school, check whether local authority consent is needed before withdrawal.','Distinguish children already attending a public school from those who have never attended.',null,'https://www.gov.scot/publications/home-education-guidance/pages/3/','guidance'),
 ('GB-NIR','GB-NIR-KB','Instruction','Education Authority guidance','Identify parental responsibility for provision and review the Education Authority’s elective home education process.','Distinguish elective home education from tuition arranged by the authority for illness.',null,'https://www.eani.org.uk/parents/other-help-for-parents/educating-your-child-at-home','guidance'),
 ('US-AL','US-AL-KB','Pathways','Alabama attendance manual','For the private tutor pathway, verify the teaching certificate and instruction conditions.','Do not transfer tutor conditions to other attendance pathways.',null,'https://www.alabamaachieves.org/wp-content/uploads/2023/11/CAS_ATT_202224_Amended-Alabama-Attendance-Manual-2-4-22_V1.0.pdf#page=38','guidance'),
 ('US-AK','US-AK-KB','Pathways','Alaska regulations and AS 14.30.010(b)(12)','Identify whether the parent or legal guardian provides the home program.','Check separately for enrolment in a correspondence school.',null,'https://education.alaska.gov/alaskan_schools/corres/pdf/Regulations.pdf#page=12','guidance'),
 ('US-AZ','US-AZ-KB','Notification','Arizona Revised Statutes 15-802','Check the affidavit of intent with the county school superintendent within 30 days of starting homeschool.','Confirm age exceptions and whether the family elected a scholarship agreement.',null,'https://www.azleg.gov/viewdocument/?docName=http%3A%2F%2Fwww.azleg.gov%2Fars%2F15%2F00802.htm','legislation'),
 ('US-AR','US-AR-KB','Notification','Notice of intent','Check the notice for the academic year with the district and state education department.','Use the correct school year form and check the midyear route.',null,'https://dese.ade.arkansas.gov/Offices/office-of-school-choice-and-parent-empowerment/home-schools/notice-of-intent','guidance'),
 ('US-CA','US-CA-KB','Registration','Private School Affidavit','Check annual affidavit filing where a family operates a private school at home.','Confirm who operates the school before assigning filing responsibility.',null,'https://www.cde.ca.gov/SP/PS/affidavit.asp','guidance'),
 ('US-CO','US-CO-KB','Instruction','Home schooling FAQ','For a nonpublic home-based program check 172 instruction days and an average of four contact hours per day.','Confirm the chosen pathway before applying the time requirements.',null,'https://www.cde.state.co.us/node/772','guidance'),
 ('US-CT','US-CT-KB','Notification','Connecticut home schooling guidance','The state asks families to contact their district and give notice. Keep a portfolio of learning samples as recommended.','Distinguish recommended district procedures from statutory obligations.',null,'https://portal.ct.gov/sde/homeschooling/homeschooling-in-connecticut','guidance'),
 ('US-DE','US-DE-KB','Reporting','Annual reporting and data','Report attendance and enrolment annually through the nonpublic school application to keep the school active.','Check both reporting windows when opening or closing a school.',null,'https://education.delaware.gov/families/k12/homeschools-and-private-schools/annual-reporting/','guidance'),
 ('US-FL','US-FL-KB','Reporting','Home education parent FAQ','Check record keeping and submission of the annual progress evaluation to the district.','Check termination and relocation procedures separately.',null,'https://www.fldoe.org/core/fileparse.php/4866/urlt/ParentHomeEdFAQ.pdf#page=1','guidance'),
 ('US-GA','US-GA-KB','Notification','Declaration of intent','Use the annual Declaration of Intent for the state home study route.','Check the start date and annual renewal window.',null,'https://gadoe.org/parent-family-resources/home-school/','guidance'),
 ('US-HI','US-HI-KB','Notification','DOE Form 4140 instructions','Review the homeschooling section of Form 4140 and its student and school details.','Confirm the applicable notice route with the receiving school.',null,'https://www.hawaiipublicschools.org/DOE%20Forms/Enrollment/Exceptions4140.pdf#page=3','form'),
 ('US-ID','US-ID-KB','Instruction','Idaho Code 33-202','Check that private instruction covers subjects commonly taught in Idaho public schools.','Review compulsory attendance age and instructional arrangement.',null,'https://legislature.idaho.gov/statutesrules/idstat/title33/t33ch2/sect33-202/','legislation'),
 ('US-IL','US-IL-KB','Pathways','State Board home schooling FAQ','The State Board does not approve homeschool curricula. Check the family’s instructional plan separately.','Confirm placement procedures before returning to public school.',null,'https://www.isbe.net/Documents/Homeschooling-FAQs.pdf#page=1','guidance'),
 ('US-IN','US-IN-KB','Records','Indiana homeschool FAQ','Keep attendance records and check the state guidance on 180 instructional days.','Confirm compulsory attendance age before applying the record requirement.',null,'https://www.in.gov/doe/files/Homeschool-FAQ-1.pdf#page=1','guidance'),
 ('US-IA','US-IA-KB','Pathways','Private instruction options','Identify the applicable private instruction option before assigning reports or assessments.','Distinguish independent and competent private instruction routes.',null,'https://educate.iowa.gov/pk-12/educational-choice/homeschooling','guidance'),
 ('US-KS','US-KS-KB','Registration','Nonaccredited private schools','Register the name and address of the nonaccredited private school with the State Board.','Check the existing registration before requesting a new filing.',null,'https://ksde.gov/student-success/learning-alternatives/nonaccredited-private-schools','guidance'),
 ('US-KY','US-KY-KB','Notification','Kentucky enrolment requirements','Check the family’s letter notifying the local public school superintendent of private schooling.','Verify the current school year and local district.',null,'https://www.education.ky.gov/comm/newtoKY/Pages/Kentucky-Enrollment-Requirements.aspx','guidance'),
 ('US-LA','US-LA-KB','Approval','BESE home study guidelines','For the approved home study route use the BESE program application and supporting material.','Check renewal requirements separately from initial approval.',null,'https://doe.louisiana.gov/docs/default-source/nonpublic-schools/bese-approved-home-study-guidelines-and-instructions.pdf?Status=Master#page=11','guidance'),
 ('US-ME','US-ME-KB','Reporting','Home instruction requirements','For continuation check the statement and previous assessment results by 1 September.','Initial notices follow a separate timetable after withdrawal.',null,'https://www.maine.gov/doe/schools/schoolops/homeinstruction/requirements','guidance'),
 ('US-MD','US-MD-KB','Records','Home instruction FAQ','For local supervision, check the portfolio demonstrating regular and thorough instruction.','Confirm the supervision option before scheduling reviews.',null,'https://marylandpublicschools.org/about/Documents/DSFSS/SSSP/HomeInstruct/HomeInstructionFAQ.pdf#page=5','guidance'),
 ('US-MA','US-MA-KB','Approval','Massachusetts home schooling law','Review the plan for advance approval by the superintendent or school committee.','Check local procedures and limits on approval conditions.',null,'https://www.mass.gov/info-details/massachusetts-law-about-home-schooling','guidance'),
 ('US-MI','US-MI-KB','Pathways','Exemption (f) home school','Under exemption (f) the family does not report to the department as a nonpublic school.','Confirm the exemption selected before asking for reports.',null,'https://www.michigan.gov/en/mde/Services/flexible-learning/options/nonpub-home/home-school-information/exemption-f-home-school','guidance'),
 ('US-MN','US-MN-KB','Reporting','Compulsory instruction compliance data','Check the annual 1 October reporting process with the resident district.','Verify whether an initial report or continuation update applies.',null,'https://education.mn.gov/MDE/dse/datasub/CompulsComplidatarepor/023637','guidance'),
 ('US-MS','US-MS-KB','Registration','Certificate of enrollment','Complete and sign the Home School Certificate of Enrollment for the child.','Confirm the receiving attendance officer and applicable filing date.',null,'https://mdek12.org/ocsa/home-school/','guidance'),
 ('US-MO','US-MO-KB','Records','Missouri statute 167.012','Review the applicable records pathway, including a teaching log, work samples and progress evaluation records.','Check age, route and statutory alternatives before requesting evidence.',null,'https://revisor.mo.gov/main/OneSection.aspx?bid=57174&section=167.012','legislation'),
 ('US-MT','US-MT-KB','Notification','County notification under Montana home school law','Check annual notification to the county superintendent where the home school is located.','The linked form is from Flathead County. Confirm local filing instructions elsewhere.',null,'https://flathead.mt.gov/application/files/1316/7545/2737/NOTIFICATION_OF_INTENT_TO_HOMESCHOOL.pdf#page=1','local'),
 ('US-NE','US-NE-KB','Pathways','Exempt school program','Review the exempt school filing and eligibility of those providing or monitoring instruction.','Check the revised eligibility provisions for instruction from 18 July 2026.','2026-07-18','https://www.education.ne.gov/fos/exempt-schools/','guidance'),
 ('US-NV','US-NV-KB','Notification','Nevada Revised Statutes 388D','Check the notice of intent and the child and parent particulars specified by statute.','Verify the applicable filing trigger before requesting a repeat notice.',null,'https://www.leg.state.nv.us/Division/Legal/LawLibrary/NRs/NRS-388D.html','legislation'),
 ('US-NH','US-NH-KB','Notification','RSA 193-A notification','Check the notice of commencement and the receiving agency selected by the parent.','Review the five business day rule for commencement after a move.',null,'https://www.education.nh.gov/sites/g/files/ehbemt326/files/inline-documents/sonh/notification-of-commencement-of-a-home-education-program.pdf#page=1','form'),
 ('US-NJ','US-NJ-KB','Instruction','Equivalent instruction guidance','Review whether education elsewhere is equivalent to instruction for children of similar grades and attainments.','Confirm individual circumstances before escalating an attendance concern.',null,'https://nj.gov/education/safety/nontraditional/faq_homeschool.shtml','guidance'),
 ('US-NM','US-NM-KB','Notification','Home school notification form and statutes','Notify the state education department within 30 days of establishing the home school.','Check the ongoing annual notification process separately.',null,'https://web.ped.nm.gov/wp-content/uploads/2025/01/Homeschool-Notification-Form-with-Statutes-2024-1.pdf#page=1','form'),
 ('US-NY','US-NY-9','Planning','NYSED home instruction','Review the district notice and individualised home instruction plan, including curriculum materials.','Check the district response date before calculating the plan timetable.',null,null,'guidance'),
 ('US-NC','US-NC-KB','Notification','Notice to operate a home school','Check the notice of intent to operate with the Division of Non-Public Education.','Distinguish opening a school from adding another learner.',null,'https://www.doa.nc.gov/divisions/non-public-education/home-schools/file-notice-intent','guidance'),
 ('US-ND','US-ND-KB','Notification','Statement of intent, NDCC 15.1-23-02','Check filing at least five days before beginning home education.','Check the separate 14-day residence rule when moving into a district.',null,'https://www.nd.gov/dpi/sites/default/files/documents/SFN%20Forms/SFN16909.pdf#page=1','form'),
 ('US-OH','US-OH-KB','Notification','Ohio home education notification','Check notice to the resident superintendent and subsequent annual notice by 30 August.','Check the five calendar day triggers for starting or changing circumstances.',null,'https://education.ohio.gov/Topics/Quality-School-Choice/Home-Schooling','guidance'),
 ('US-OK','US-OK-KB','Instruction','Oklahoma home school guidance','Review good-faith provision of equivalent instruction. The department distinguishes recommended practices from mandates.','Keep suggested schedules advisory unless a binding source is confirmed.',null,'https://oklahoma.gov/education/services/school-choice/home-school.html','guidance'),
 ('US-OR','US-OR-KB','Notification','Oregon education options FAQ','Check notice to the relevant Education Service District for home schooling.','Distinguish independent home schooling from enrolment in an online public school.',null,'https://www.oregon.gov/ode/learning-options/Documents/Remote_Online_Learning_Policy_FAQ.pdf#page=5','guidance'),
 ('US-PA','US-PA-KB','Notification','Home education program circular','Check the supervisor’s affidavit or unsworn declaration with the resident district superintendent.','Separate starting a program from the annual 1 August filing.',null,'https://www.pa.gov/agencies/education/resources/policies-acts-and-laws/basic-education-circulars-becs/purdons-statutes/home-education-program','guidance'),
 ('US-RI','US-RI-KB','Approval','Rhode Island home schooling guidance','Contact the local school district for approval of home instruction.','Check local requirements when changing districts.',null,'https://ride.ri.gov/students-families/education-programs/home-schooling','guidance'),
 ('US-SC','US-SC-KB','Pathways','South Carolina home schooling options','Identify which of the three statutory options applies before assigning supervision requirements.','Distinguish district oversight from association routes.',null,'https://www.ed.sc.gov/districts-schools/state-accountability/home-schooling/','guidance'),
 ('US-SD','US-SD-KB','Notification','Alternative instruction notification','Check the alternative instruction notification and the current learner details.','The form calls for an update within 30 days of public or nonpublic school enrolment.',null,'https://doe.sd.gov/oatq/documents/AltInstNotif-Form-26.pdf#page=1','form'),
 ('US-TN','US-TN-KB','Notification','Independent home school requirements','Check the intent form with the local school system for the independent home school route.','Confirm the route before applying independent school documentation rules.',null,'https://www.tn.gov/content/dam/tn/education/nonpublic/Independent_Home_School_Requirements.pdf#page=1','guidance'),
 ('US-TX','US-TX-12','Pathways','Texas Education Agency guidance','The agency does not approve or register home school programs. Check the applicable instruction criteria separately.','Review withdrawal and return procedures with the local school.',null,null,'guidance'),
 ('US-UT','US-UT-KB','Notification','Utah Code 53G-6-204 guidance','Check the initial one-time notice to the local school board in the district of residence.','Review the revised notice process before requesting an older affidavit.',null,'https://schools.utah.gov/parent/homeschool','guidance'),
 ('US-VT','US-VT-KB','Registration','Home study enrolment notice','For first enrolment, check the notice and professional evidence or accepted public school documentation.','Check continuation separately before requesting first-time evidence.',null,'https://education.vermont.gov/document/home-study-enrollment-notice-intent','guidance'),
 ('US-VA','US-VA-KB','Instruction','Virginia home instruction','Record which qualification route is used and evidence that the parent satisfies it.','Distinguish home instruction from other attendance exceptions.',null,'https://www.doe.virginia.gov/parents-students/for-parents/home-instruction','guidance'),
 ('US-WA','US-WA-KB','Notification','RCW 28A.200.010','Check the annual declaration of intent with the superintendent by 15 September or the applicable term-based alternative.','Check the two-week option at the beginning of a public school term.',null,'https://app.leg.wa.gov/rcw/default.aspx?cite=28A.200.010','legislation'),
 ('US-WV','US-WV-KB','Notification','West Virginia Code 18-8-1','Check the applicable home instruction notice route with the county superintendent.','On a county move check notice to the former county and a new filing with the receiving county.',null,'https://code.wvlegislature.gov/18-8-1/','legislation'),
 ('US-WI','US-WI-KB','Reporting','PI-1206 enrolment report','Check the home-based private educational program enrolment report in HOMER for the correct year.','Update the existing submission for changes during the school year.',null,'https://sms.dpi.wi.gov/HomeSchoolParent/','guidance'),
 ('US-WY','US-WY-KB','Records','Wyoming HB0046, 2025','The 2025 change removed annual submission of the home curriculum to the local board.','Retain earlier history and avoid carrying the former filing obligation into later periods.','2025-07-01','https://wyoleg.gov/2025/Summaries/HB0046.pdf#page=1','guidance'),
 ('US-DC','US-DC-KB','Notification','OSSE intent to homeschool','Check notice to OSSE at least 15 business days before the first day of home instruction.','Confirm timing and the separate process for continuing families.',null,'https://osse.dc.gov/page/apply-homeschool','guidance');
insert into authority_enrolment_private.legal_sources(jurisdiction,source_id,version,title,kind,scope_note,status,url,researched_on,review_due)
 select region,source_id,1,title,kind,summary,'watch',url,date '2026-12-20',date '2027-03-20'
 from coverage_seed where url is not null;
insert into authority_enrolment_private.knowledge_editions
 select region,1,source_id,1,topic,title,summary,transition_note,starts,date '2026-12-20',date '2027-03-20' from coverage_seed;

-- Divide the daily sweep into fixed groups, retaining the original twelve in group zero.
alter table authority_enrolment_private.watch_runs add column shard int not null default 0 check(shard between 0 and 5);
create view authority_enrolment_private.watch_groups with (security_invoker=true) as
 select s.*,case when source_id like '%-KB' then
  1+((row_number() over(partition by (source_id like '%-KB') order by jurisdiction,source_id)-1)%5)::int
  else 0 end as shard
 from authority_enrolment_private.watch_sources s where status<>'retired';
revoke all on authority_enrolment_private.watch_groups from public,anon,authenticated,service_role;
create or replace function public.authority_watch_claim(p_ticket uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare job bigint;
begin
 update authority_enrolment_private.watch_runs set claimed=now()
 where receipt=sha256(uuid_send(p_ticket)) and claimed is null and issued>now()-interval '2 minutes'
 returning id into job;
 if not found then raise insufficient_privilege;end if;
 return jsonb_build_object('run',job,'sources',(select jsonb_agg(to_jsonb(s)||jsonb_build_object(
  'prior',h.fingerprint,'sample',h.sample) order by s.source_id)
  from authority_enrolment_private.watch_groups s
  left join lateral (select fingerprint,sample from authority_enrolment_private.watch_log
   where jurisdiction=s.jurisdiction and source_id=s.source_id and version=s.version and sample is not null
   order by run_id desc limit 1) h on true where s.shard=(select shard from authority_enrolment_private.watch_runs where id=job)));
end $$;

create or replace function public.authority_watch_record(p_run bigint,p_rows jsonb) returns int language plpgsql security definer set search_path='' as $$
declare saved int;
begin
 if not exists(select from authority_enrolment_private.watch_runs where id=p_run and claimed>now()-interval '4 minutes')
 then raise insufficient_privilege;end if;
 insert into authority_enrolment_private.watch_log(run_id,jurisdiction,source_id,version,outcome,fingerprint,sample,priority,detail,previous_excerpt,revised_excerpt)
 select p_run,s.jurisdiction,s.source_id,s.version,
 case when r.digest is null then 'failed' when h.fingerprint is null then 'baseline'
 when h.fingerprint=r.digest then 'unchanged' else 'changed' end,
 r.digest,case when r.digest is distinct from h.fingerprint then r.body end,
 case when r.digest is null then 'Check access' when h.fingerprint is null then 'Baseline'
 when h.fingerprint=r.digest then 'Stable' when r.urgent then 'Priority review' else 'Review' end,
 left(r.detail,160),left(r.before_text,500),left(r.after_text,500)
 from jsonb_to_recordset(p_rows) r(jurisdiction text,source_id text,version int,digest text,body text,urgent boolean,
 detail text,before_text text,after_text text)
 join authority_enrolment_private.watch_groups s using(jurisdiction,source_id,version)
 left join lateral (select fingerprint from authority_enrolment_private.watch_log
  where jurisdiction=s.jurisdiction and source_id=s.source_id and version=s.version and sample is not null
  order by run_id desc limit 1) h on true
 where s.shard=(select shard from authority_enrolment_private.watch_runs where id=p_run) and (r.digest is null and r.body is null or
 (r.digest ~ '^[a-f0-9]{64}$' and length(r.body) between 1 and 150000));
 get diagnostics saved=row_count;
 return saved;
end $$;

-- A fresh technical check is distinct from a registrar's assessment of the source.
create function authority_enrolment_private.coverage(org uuid) returns jsonb language sql stable set search_path='' as $$
 with latest as (select distinct on(jurisdiction) * from authority_enrolment_private.knowledge_editions order by jurisdiction,edition desc),
 base as (
 select j.country,j.name,j.kind,k.*,s.url,s.kind as source_kind,s.status,
 exists(select from authority_enrolment_private.framework_sources f join authority_enrolment_private.rule_packs p
  on p.profile=f.jurisdiction and p.revision=f.revision where f.jurisdiction=j.code and p.revision=1
  and (now() at time zone p.zone)::date between p.valid_from and p.valid_until) preview,
 h.observed,h.outcome,h.detail,change.run_id as baseline,r.finding,r.reason,r.recorded,r.source_run,coalesce(r.seq,0) as seq,
 case when w.version is distinct from k.version or w.status='retired' then 'Replaced'
  when h.observed is null then 'Pending'
  when h.outcome='failed' then 'Failed'
  when h.observed<now()-interval '30 hours' then 'Stale'
  else 'Current' end health
 from latest k join authority_enrolment_private.jurisdictions j on j.code=k.jurisdiction
 join authority_enrolment_private.legal_sources s using(jurisdiction,source_id,version)
 left join authority_enrolment_private.watch_sources w on w.jurisdiction=k.jurisdiction and w.source_id=k.source_id
 left join lateral (select observed,outcome,detail from authority_enrolment_private.watch_log
  where jurisdiction=k.jurisdiction and source_id=k.source_id and version=k.version order by run_id desc limit 1) h on true
 left join lateral (select run_id from authority_enrolment_private.watch_log
  where jurisdiction=k.jurisdiction and source_id=k.source_id and version=k.version and outcome in ('baseline','changed')
  order by run_id desc limit 1) change on true
 left join lateral (select seq,finding,reason,recorded,source_run from authority_enrolment_private.knowledge_reviews
  where authority_id=org and jurisdiction=k.jurisdiction and edition=k.edition order by seq desc limit 1) r on true
 )
 select jsonb_agg(to_jsonb(b)||jsonb_build_object('confidence',case
 when finding='question' then 'Question raised'
 when health<>'Current' then 'Manual check'
 when current_date>=revisit or (recorded is not null and recorded<now()-interval '90 days') then 'Review due'
 when finding='checked' and baseline=source_run then 'Registrar checked'
 when outcome='changed' or (source_run is not null and baseline<>source_run) then 'Recheck edit'
 else 'Research only' end) order by country,name) from base b
$$;
revoke all on function authority_enrolment_private.coverage(uuid) from public,anon,authenticated,service_role;

create function public.authority_knowledge(p_authority_id uuid,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare org uuid:=p_authority_id; entry jsonb; decision text:=p_data->>'finding'; reason_text text:=trim(p_data->>'reason');
begin
 perform authority_enrolment_private.require_admin(org);
 if not exists(select from authority_enrolment_private.staff where authority_id=org and user_id=auth.uid() and active and is_registrar)
 then raise insufficient_privilege;end if;
 if decision is not null then
  if decision not in ('question','checked') or coalesce(length(reason_text),0) not between 8 and 800 then raise invalid_parameter_value;end if;
  perform pg_advisory_xact_lock(hashtextextended('knowledge:'||org::text,0));
  select v into entry from jsonb_array_elements(authority_enrolment_private.coverage(org)) v
   where v->>'jurisdiction'=p_data->>'jurisdiction';
  if not found or entry->'seq' is distinct from p_data->'seq' or entry->'edition' is distinct from p_data->'edition'
   or entry->'baseline' is distinct from p_data->'baseline'
   or (decision='checked' and (entry->>'health'<>'Current' or current_date>=(entry->>'revisit')::date))
  then raise exception using errcode='PT409',message='Refresh the source and review status';end if;
  insert into authority_enrolment_private.knowledge_reviews values(org,entry->>'jurisdiction',(entry->>'edition')::int,
   (entry->>'seq')::int+1,auth.uid(),default,decision,reason_text,(entry->>'baseline')::bigint);
 end if;
 return authority_enrolment_private.coverage(org);
end $$;
revoke all on function public.authority_knowledge(uuid,jsonb) from public,anon,service_role;
grant execute on function public.authority_knowledge(uuid,jsonb) to authenticated;
