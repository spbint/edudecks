-- 4.8P.3. Bounded research findings for revision 1, never legal approval.
create function authority_enrolment_private.statutory_checks()
returns table(region text,rule_id text,finding text,source_id text,locator text,analysis text,supplement text)
language sql immutable set search_path='' as $$
 values
 ('AU-ACT','intent','Match','AU-ACT-KB','ACT registration • Statement of Intent','The initial three months run from the certificate start. Keep the annual progress report and the renewal lead time on separate clocks.',null),
 ('AU-NSW','lead','Match','AU-NSW-KB','Registration processing time','The 12 weeks are recommended planning time. The preview correctly treats them as optional and separately describes the 15-week renewal intake.',null),
 ('AU-NT','notice','Verify','AU-NT-KB','Education Act • change of particulars','The label mentions program changes and cessation. Check the current Act for wider changes to application details before relying on this 14-day trigger.','https://www.legislation.nt.gov.au/api/sitecore/Act/PDF_History?id=20593#page=35'),
 ('AU-QLD','temporary','Match','AU-QLD-ASSURANCE-KB','QHE • temporary provisional registration','The 60-day route is distinct from the 90-day decision period. The temporary request excludes the program and annual report. Do not extend this exclusion to ongoing registration.',null),
 ('AU-SA','application','Verify','AU-SA-KB','School enrolment and exemption','The exemption prompt asks about attendance. Verify enrolment at the relevant school and any exception explicitly before telling a family they can start.','https://www.education.sa.gov.au/docs/curriculum/guide-to-home-education-in-south-australia.pdf?v=1568102013#page=20'),
 ('AU-TAS','hep_future','Match','AU-TAS-P1-STANDARDS-KB','Education Regulations 2017 • Schedule 1, item 10','The age threshold includes 13. Future pathways belong in the individual program. Do not turn them into a separate annual filing.',null),
 ('AU-VIC','annual','Verify','AU-VIC-P1-REGS-KB','Education and Training Reform Regulations • reg 78','The preview calculates 29 November from wording that says before 30 November. Confirm the operative consolidation and notice method before treating that calculated day as a hard cutoff.',null),
 ('AU-WA','moderation','Match','AU-WA-EVAL-KB','First evaluation meeting','The moderator contact uses three months from registration. Preserve the distinction between arranging the meeting and completing the evaluation.',null),
 ('GB-ENG','withdrawal','Verify','GB-ENG-7','Children’s Wellbeing and Schools Act 2026 • s 38','The preview covers withdrawal and permission. Establish commencement and transitional duties for children outside school from the current orders before adding register tasks.',null),
 ('GB-NIR','sa1','Match','GB-NIR-KB','Education Authority • deregistration','The school supplies SA1. Keep the parent’s notification letter separate and check statement-specific arrangements before removal.',null),
 ('GB-SCT','consent','Match','GB-SCT-KB','Home education guidance • Who needs consent?','The prior public school and authority area matter. A family that never attended a public school in that area must not automatically enter the consent route.',null),
 ('GB-WLS','consent','Match','GB-WLS-KB','Elective home education guidance • 2.11','Check the local authority arrangement behind the special school placement. Preserve the consent condition separately from an ordinary withdrawal letter.',null),
 ('US-AK','parent','Verify','US-AK-KB','AS 14.30.010(b)(12)','The independent route specifies instruction by a parent or legal guardian. Obtain the current primary text before extending this treatment to provider-led arrangements.',null),
 ('US-AL','tutor','Verify','US-AL-KB','Ala. Code §16-28-5','State material identifies a separate tutor route. Verify the current tutor qualifications, timetable and filing recipient against the Code before applying provider reporting rules.',null),
 ('US-AR','late','Gap','US-AR-KB','6 CAR §33-103(c)–(e)','A generic restriction warning misses the disciplinary and outstanding school property branches. Check eligibility exceptions and any waiting-period waiver separately before suggesting withdrawal.',null),
 ('US-AZ','affidavit','Match','US-AZ-KB','A.R.S. §15-802 • affidavit','Starting again after termination requires a fresh affidavit within 30 days. Continuing uninterrupted instruction does not create a yearly filing.',null),
 ('US-CA','annual','Match','US-CA-ROUTE-KB','CDE • Private School Affidavit filing period','The statutory October 1–15 window differs from portal availability. Keep late openings separate and identify the operator before assigning a filing.',null),
 ('US-CO','evaluation_3','Gap','US-CO-KB','C.R.S. §22-33-104.5(5) • assessment follow-up','Grade evaluations end at filing in the preview. Add human review of low results, retesting and placement exceptions before drawing conclusions about continued home education.','https://content.leg.colorado.gov/sites/default/files/r25-570-school-choice-in-colorado-issue-brief-accessible.pdf#page=2'),
 ('US-CT','intent','Verify','US-CT-ROUTE-KB','Public Act 26-37 • §1','Keep the 2027 withdrawal and 2028 intent milestones separate. Confirm cohort, exceptions and approved forms at commencement. Do not activate future duties early.',null),
 ('US-DC','stop','Match','US-DC-KB','DCMR chapter 52 • discontinuation','The 15-day lead excludes weekends and District holidays. Keep the end notification separate from the continuing annual notice.',null),
 ('US-DE','enrolment','Match','US-DE-KB','DDOE • annual reporting','October 5 concerns the September count. July 31 concerns attendance. Keep both returns with the responsible nonpublic school.','https://education.delaware.gov/?page_id=5627'),
 ('US-FL','portfolio','Match','US-FL-KB','Fla. Stat. §1002.41(1) • portfolio','Two-year retention and inspection on 15 days of written notice are distinct from annual evaluation. Routine submission of the portfolio is unsupported.',null),
 ('US-GA','initial','Verify','US-GA-KB','O.C.G.A. §20-2-690(c)(1)','The enacted amendment supports a 30-day start trigger and September renewal. Check the current consolidation and declaration process before automating.','https://gov.georgia.gov/document/signed-legislation/hb-530pdf/download#page=1'),
 ('US-HI','test_3','Match','US-HI-ASSURANCE-KB','HIDOE FAQ • revised February 2026, p 4','Grades 3, 5, 8 and 10 have separate assessment checks. Keep yearly progress reporting independent. The working FAQ does not repair the obsolete filing link.',null),
 ('US-IA','term_2','Match','US-IA-KB','Iowa DOE • Competent Private Instruction','148 days and 37 per quarter apply to CPI. Do not import the quarterly count into independent private instruction or infer a universal Form A requirement.',null),
 ('US-ID','subjects','Match','US-ID-ROUTE-KB','Idaho Code §33-202','The school commencement age test and parent-directed instruction are represented. Confirm the period of instruction separately from the subject list.',null),
 ('US-IL','notice','Match','US-IL-KB','ISBE homeschool FAQ • withdrawal and notice','Regional notification is voluntary. School withdrawal is separate. A missing voluntary form cannot establish a violation.',null),
 ('US-IN','term','Match','US-IN-ROUTE-KB','Indiana DOE • instructional days','The 180-day check credits days already attended before a midyear transfer. Do not impose a uniform daily timetable.',null),
 ('US-KS','teacher','Match','US-KS-KB','KSDE • non-accredited private schools','Competence is the relevant instructor standard. Keep duration tied to substantial equivalence and avoid a blanket certification requirement.',null),
 ('US-KY','term','Verify','US-KY-KB','KRS 159.160 • scope of source','The cited notice provision supports the two-week report. It does not establish teaching hours or subjects. Add current term and curriculum authorities before calculating minima.',null),
 ('US-LA','renew','Match','US-LA-FILING-KB','La. R.S. 17:236.1 • renewal','Use the later of October 1 and twelve months after initial approval for the applicable home study renewal. Keep the nonpublic school route separate.',null),
 ('US-MA','approval','Match','US-MA-DESE-KB','DESE • home schooling approval','Approval belongs to the resident district for compulsory-age learners. Check its actual conditions before assigning a particular progress measure.',null),
 ('US-MD','portfolio','Match','US-MD-KB','COMAR 13A.10.01.01 • portfolio review','Semester reviews and the three-review ceiling are distinct. The ceiling is not a target. Keep institutional supervision separate.',null),
 ('US-ME','continue','Match','US-ME-KB','20-A §5001-A • subsequent years','September 1 continuation includes assessment and goes to local officials and the commissioner. Initial notice has a separate ten-calendar-day trigger.',null),
 ('US-MI','report','Verify','US-MI-ROUTE-KB','MCL 380.1561(3)(a) and (f)','The preview separates the two exemptions. Verify current reporting for a combined election and service requests before seeking records.',null),
 ('US-MN','extra','Match','US-MN-KB','Minn. Stat. §120A.22 subd 11(c)','The total battery threshold includes the 30th percentile. The one-grade-below condition is an alternative trigger for further evaluation.',null),
 ('US-MO','term','Match','US-MO-KB','RSMo §167.012 • hours','400 hours at the regular location are within the 600 core hours, themselves within 1,000. Preserve the age condition and avoid adding these figures.','https://www.revisor.mo.gov/main/OneSection.aspx?bid=57174&section=167.012'),
 ('US-MS','annual','Match','US-MS-KB','MDE • home school enrolment','The agency gives August 15 for the regular yearly process. Refer midyear cases to the attendance officer rather than marking them late automatically.',null),
 ('US-MT','subjects','Match','US-MT-KB','MCA §20-5-109 • home school conditions','The course must cover the relevant basic subjects. Keep grade-specific time and exceptions separate from attendance record access.',null),
 ('US-NC','notice','Gap','US-NC-KB','DNPE closure guidance • G.S. 115C-552(b)','The preview covers opening and operation but omits notifying DNPE on closure. Distinguish the last learner leaving from one learner leaving a continuing home school.','https://www.dnpesys.nc.gov/NPEPublic/help/whyclosehomeschool.html'),
 ('US-ND','move','Match','US-ND-KB','NDCC 15.1-23-02 • statement of intent','A district move uses fourteen days after residence. The ordinary start uses five days beforehand. Do not stack the two dates.',null),
 ('US-NE','late','Gap','US-NE-KB','NDE • §28-711.01, effective 18 July 2026','A qualifying department notice can invalidate a new election during a transfer restriction of up to 14 days, ending earlier on further notice. Refer to an authorised officer. Do not collect allegations.',null),
 ('US-NH','declare','Match','US-NH-KB','RSA 193-A:3 • declaration','Distinguish the withdrawal and public program triggers from the otherwise optional declaration. Do not reinstate the former assessment process.',null),
 ('US-NJ','subjects','Match','US-NJ-KB','NJDOE • N.J.S.A. 18A:38-25','Equivalent instruction is the general test. Check any transfer paperwork separately. The benchmark does not authorise blanket approval requirements.',null),
 ('US-NM','initial','Match','US-NM-KB','NMPED • establishment and renewal','A new school has a 30-day trigger. August 1 applies in subsequent years. Preserve the establishment date.',null),
 ('US-NV','notice_2','Match','US-NV-KB','NRS 388D.020 • withdrawal','The ten-day withdrawal limit does not displace notice before starting. A change of residence needs its own trigger.',null),
 ('US-NY','plan','Verify','US-NY-9','8 NYCRR §100.10 • IHIP','The department confirms the district material and plan process. Check the later-of filing calculation and grade-specific assessment alternatives directly against the current regulation.',null),
 ('US-OH','annual','Match','US-OH-KB','Ohio Rev. Code §3321.042(C)','August 30 follows the initial year. Keep the five-calendar-day commencement, move and withdrawal triggers separate.',null),
 ('US-OK','subjects','Match','US-OK-KB','OSDE • instruction and equivalence','Good-faith equivalent instruction is the benchmark. Avoid turning a suggested daily timetable into a compulsory attendance threshold.',null),
 ('US-OR','test_3','Match','US-OR-KB','ODE • testing grades','The standard sequence is grades 3, 5, 8 and 10. Confirm first-test timing and individual arrangements before applying the standard dates.',null),
 ('US-PA','filing','Match','US-PA-CODE-KB','24 P.S. §13-1327.1(b)','Initial filing precedes commencement. August 1 governs subsequent years. Do not collapse annual filing and evaluator certification into one deadline.',null),
 ('US-RI','progress','Match','US-RI-KB','RIDE • progress and reports','Agree the evaluation method with the committee. Preserve regular reporting separately from retaining results when the family agrees to testing.',null),
 ('US-SC','association','Match','US-SC-KB','S.C. Code §59-65-47','The third option requires an association with at least 50 members. Do not transfer the district testing process into this route.',null),
 ('US-SD','transition','Gap','US-SD-KB','SDCL §13-27-7 • transitions','The transition prompt points to §13-27-3 and omits the 30-day limit. Anchor it to the school enrolment or district move under §13-27-7.','https://sdlegislature.gov/api/Statutes/13-27-7.html'),
 ('US-TN','test_5','Match','US-TN-KB','Tennessee DOE • independent home school testing','Independent testing covers grades 5, 7 and 9. Check school affiliation before extending this to umbrella or online arrangements.',null),
 ('US-TX','annual','Match','US-TX-P1-DISTRICT-KB','TEA • district assurance letter','A specific district enquiry can prompt an assurance. The letter is not an annual reporting obligation. Keep optional learning samples private.',null),
 ('US-UT','receipt','Match','US-UT-KB','Utah school board • notification receipt','The district issues the receipt within 30 days. A late district response is not a missed family filing.',null),
 ('US-VA','notice','Match','US-VA-KB','Va. Code §22.1-254.1(B)–(C)','August 15 is the ordinary intention date. August 1 is for progress evidence. Preserve separate rules for a midyear move or start.',null),
 ('US-VT','initial','Match','US-VT-KB','16 V.S.A. §166b(a)–(b)','Notice precedes commencement by at least ten business days. The Secretary’s acknowledgement is a separate clock following a complete submission.',null),
 ('US-WA','intent','Match','US-WA-KB','RCW 28A.200.010(1)(a)','September 15 and the two-week public term alternative both appear. Do not impose a single fixed deadline on every start.',null),
 ('US-WI','term','Verify','US-WI-STATUTE-KB','Wis. Stat. §118.165(1)(c)–(d)','Agency material supports the 875-hour benchmark. Confirm the current statute and subject scope independently. HOMER documents filing only.','https://dpi.wi.gov/sites/default/files/imce/parental-education-options/pdf/home%20based%20statutes.pdf#page=2'),
 ('US-WV','annual','Match','US-WV-ASSURANCE-KB','W. Va. Code §18-8-1 • notice route','Annual assessment and three-year retention differ from June 30 filing in grades 3, 5, 8 and 11. Do not extend the filing to all years.',null),
 ('US-WY','submission','Match','US-WY-ROUTE-KB','HB0046 • effective 1 July 2025','The former annual curriculum submission was removed. Preserve instruction and separately assess any funded program conditions.',null)
$$;
revoke all on function authority_enrolment_private.statutory_checks() from public,anon,authenticated,service_role;

create or replace function authority_enrolment_private.regulatory_register(org uuid) returns jsonb
language sql stable set search_path='' as $$
 with library as materialized (
  select b,b->>'jurisdiction' region from jsonb_array_elements(authority_enrolment_private.coverage(org)) b
 ), packs as materialized (
  select l.*,q.focus,
    (select jsonb_build_object('asOf','2026-12-21','rule',d.rule_id,'label',r->>'label','finding',d.finding,
     'source',d.source_id,'locator',d.locator,'analysis',d.analysis,'supplement',d.supplement,
     'windows',(select count(*) from jsonb_array_elements(p.rules) e where e ? 'window'),
     'applicable',(select count(*) from jsonb_array_elements(p.rules) e where e->>'mode' in ('required','prohibited')))
     from authority_enrolment_private.statutory_checks() d
     join authority_enrolment_private.framework_sources f on f.jurisdiction=d.region and f.source_id=d.source_id
     cross join lateral jsonb_array_elements(p.rules) r
     where d.region=l.region and f.revision=p.revision and r->>'id'=d.rule_id) checkpoint,p.revision,p.rules,p.zone,p.valid_from,p.valid_until,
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
 case when p.checkpoint is null then 'Missing statutory checkpoint'
  when p.checkpoint->>'finding'='Gap' then 'Statutory coverage gap'
  when p.checkpoint->>'finding'='Verify' then 'Verify applicable text and scope' end,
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
 encode(sha256(convert_to(jsonb_build_array(p.region,p.revision,p.rules,p.focus,p.checkpoint,p.config,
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
 'checkpoint',checkpoint,'enforceable',false,'focus',focus,'revision',revision,'refs',coalesce(refs,'[]'),'failures',coalesce(failures,0),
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
