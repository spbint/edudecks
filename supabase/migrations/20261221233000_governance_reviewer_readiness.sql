-- 4.8P.7. Keep the previous edition intact. P.6 includes checkpoint content in the review stamp.
alter function authority_enrolment_private.provision_review() rename to provision_review_p5;
revoke all on function authority_enrolment_private.provision_review_p5() from public,anon,authenticated,service_role;
create function authority_enrolment_private.provision_review()
returns table(region text,entries jsonb,finding jsonb)
language sql immutable set search_path='' as $$
 with amendments as (
  select * from jsonb_to_recordset($data$[
 {
  "region": "AU-NT",
  "entries": {},
  "review": {
   "timing": "Consolidation dated 6 November 2026. Verify the commencement of s 48 separately.",
   "action": "Record which of the three events occurred and when. Test written receipt by the CEO against each 14-day window. Check the approval year separately.",
   "source": "https://legislation.nt.gov.au/api/sitecore/Act/PDF?id=11772#page=37",
   "title": "Education Act 2015 ss 46, 48"
  }
 },
 {
  "region": "AU-SA",
  "entries": {},
  "review": {
   "timing": "Check the effective period of the written exemption, including any variation or revocation.",
   "action": "Compare the school enrolment and attendance duties with the actual terms of the exemption. A pending application is insufficient. Separate the department checklist from ministerial powers.",
   "source": "https://www.legislation.sa.gov.au/_legislation-documents/lz/c/a/education-and-childrens-services-act-2019/current/2019.19.auth.pdf#page=101",
   "title": "Education and Children’s Services Act 2019 s 133 and transitional cl 30"
  }
 },
 {
  "region": "AU-VIC",
  "entries": {},
  "review": {
   "timing": "Version 009 in force from 28 June 2022. This is an edition date.",
   "action": "Separate renewal before 30 November from an application by 30 November. Inspect the operative regulation and any timing relief before treating notice as late.",
   "source": "https://www.legislation.vic.gov.au/in-force/statutory-rules/education-and-training-reform-regulations-2017",
   "title": "Regulations 2017 • authorised version history, rr 72 and 78"
  }
 },
 {
  "region": "GB-ENG",
  "entries": {},
  "review": {
   "timing": "Section 38 commenced for specified purposes at Royal Assent. General implementation needs separate authority.",
   "action": "Require the relevant order, country, cohort and transition date before scheduling a registration demand. Check withdrawal separately from registration.",
   "source": "https://www.legislation.gov.uk/ukpga/2026/21/section/38",
   "title": "2026 Act s 38 • commencement annotation I1 and s 78"
  }
 },
 {
  "region": "US-AK",
  "entries": {},
  "review": {
   "timing": "Chapter 68 took effect 2 September 1997. Verify subsequent amendments.",
   "action": "Identify the actual educator and location. The paragraph covers the parent or legal guardian in the child’s home. Route other educators and correspondence programmes separately.",
   "source": "https://www.akleg.gov/pdf/billfiles/SLAs/SLA%201997/CH%2068%20SLA%201997.pdf#page=2",
   "title": "SLA 1997 ch 68 §1 • AS 14.30.010(b)(12)"
  }
 },
 {
  "region": "US-AL",
  "entries": {
   "private": {
    "kind": "Legislation",
    "url": "https://alison.legislature.state.al.us/files/pdf/SearchableInstruments/2014RS/PrintFiles/SB38-Enr.pdf#page=5",
    "cite": "Alabama Act 2014-245 §4 • §16-28-1(1), pp. 5–7",
    "scope": "Verify the nongovernmental operator and grade range. A home location alone does not establish the route.",
    "edition": "Enrolled SB38 §10 • effective 1 July 2014 per legislative summary. Check later amendments.",
    "dateUrl": "https://alaleg.gov/lsa/legal-division/publications/summaries-2014-general-acts"
   },
   "church": {
    "kind": "Legislation",
    "url": "https://alison.legislature.state.al.us/files/pdf/SearchableInstruments/2014RS/PrintFiles/SB38-Enr.pdf#page=7",
    "cite": "Alabama Act 2014-245 §4 • §16-28-7, p. 7",
    "scope": "Check the responsible adult’s filing, administrator countersignature and prior authorisation for cessation notice.",
    "edition": "Enrolled SB38 §10 • effective 1 July 2014 per legislative summary. Check later amendments.",
    "dateUrl": "https://alaleg.gov/lsa/legal-division/publications/summaries-2014-general-acts"
   },
   "church_report": {
    "kind": "Legislation",
    "url": "https://alison.legislature.state.al.us/files/pdf/SearchableInstruments/2014RS/PrintFiles/SB38-Enr.pdf#page=6",
    "cite": "Alabama Act 2014-245 §4 • §16-28-7, pp. 6–7",
    "scope": "Exclude church schools from the provider reporting schedule. Check the separate church filing and exit procedure.",
    "edition": "Enrolled SB38 §10 • effective 1 July 2014 per legislative summary. Check later amendments.",
    "dateUrl": "https://alaleg.gov/lsa/legal-division/publications/summaries-2014-general-acts"
   },
   "report_1": {
    "kind": "Legislation",
    "url": "https://alison.legislature.state.al.us/files/pdf/SearchableInstruments/2014RS/PrintFiles/SB38-Enr.pdf#page=6",
    "cite": "Alabama Act 2014-245 §4 • §16-28-7, pp. 6–7",
    "scope": "Identify the private school principal teacher and correct superintendent. Check day five from public school opening and at least weekly enrolment and qualifying absence updates.",
    "edition": "Enrolled SB38 §10 • effective 1 July 2014 per legislative summary. Check later amendments.",
    "dateUrl": "https://alaleg.gov/lsa/legal-division/publications/summaries-2014-general-acts"
   },
   "report_3": {
    "kind": "Legislation",
    "url": "https://alison.legislature.state.al.us/files/pdf/SearchableInstruments/2014RS/PrintFiles/SB38-Enr.pdf#page=6",
    "cite": "Alabama Act 2014-245 §4 • §16-28-7, pp. 6–7",
    "scope": "Check the tutor’s fifth-day and weekly duties separately from the pre-instruction statement and daily register under §16-28-5.",
    "edition": "Enrolled SB38 §10 • effective 1 July 2014 per legislative summary. Check later amendments.",
    "dateUrl": "https://alaleg.gov/lsa/legal-division/publications/summaries-2014-general-acts"
   }
  },
  "review": {
   "timing": "Act 2014-245 applies from 1 July 2014. Establish the separate commencement of §16-28-5.",
   "action": "Check certification, subject and timetable records and the pre-instruction statement. Independently check the tutor reporting schedule and exclude the church route.",
   "source": "https://alison.legislature.state.al.us/files/pdf/SearchableInstruments/2014RS/PrintFiles/SB38-Enr.pdf#page=6",
   "title": "SB38 §4 • provider reporting, pp. 6–7"
  }
 },
 {
  "region": "US-AR",
  "entries": {},
  "review": {
   "timing": "Use the applicable rule edition. The document print date alone gives no commencement proof.",
   "action": "Check the 15 August or five-school-day route, waiver and separate disciplinary and property conditions. A district move has a 30-calendar-day residency clock.",
   "source": "https://dese.ade.arkansas.gov/Files/Home_Schools_6CARpt.33_Legal.pdf#page=3",
   "title": "6 CAR pt 33 §§103–104 • pp. 3–6"
  }
 },
 {
  "region": "US-CO",
  "entries": {},
  "review": {
   "timing": "Historical codification only. Compare the current title and amendment history before reliance.",
   "action": "Check assessment method first. For a test result at or below percentile 13 verify the retest opportunity. Do not transfer that threshold to the qualified evaluation route.",
   "source": "https://content.leg.colorado.gov/sites/default/files/images/olls/crs2016-title-22.pdf#page=622",
   "title": "2016 CRS §22-33-104.5(5) • historical cross-check"
  }
 },
 {
  "region": "US-CT",
  "entries": {},
  "review": {
   "timing": "§2 effective 1 July 2026. §1 effective 1 July 2027. Annual intent begins in the school year starting 1 July 2028.",
   "action": "For 1 October, check age, prior forms, options and exceptions. Public attendance or a qualifying nonpublic report can satisfy the requirement. Check withdrawal and district changes separately.",
   "source": "https://prdext3.cga.ct.gov/2026/ACT/PA/PDF/2026PA-00037-R00HB-05468-PA.PDF#page=3",
   "title": "PA 26-37 §§1–2, especially §10-184(c)–(e)"
  }
 },
 {
  "region": "US-GA",
  "entries": {
   "term": {
    "kind": "Legislation",
    "url": "https://dlg.usg.edu/record/dlg_ggpd_y-ga-bl407-b2012-bv-p1-bbk-p1-belec-p-btext",
    "cite": "Georgia Laws 2012 Act 642 §1, p. 649 • §20-2-690(c)(5)",
    "scope": "Check the equivalent of 180 days per 12 months and at least 4½ hours per day. Assess physical inability separately before applying the schedule.",
    "edition": "Act 642 §6 • §1 applies from school year 2012–13. Effective 1 July 2012 per Assembly summary. Check later amendments to this paragraph.",
    "dateUrl": "https://www.legis.ga.gov/api/document/docs/default-source/general-statutes/2012sumdoc.pdf%3Fsfvrsn%3D77e95ae6_2#page=18"
   },
   "progress": {
    "kind": "Legislation",
    "url": "https://dlg.usg.edu/record/dlg_ggpd_y-ga-bl407-b2012-bv-p1-bbk-p1-belec-p-btext",
    "cite": "Georgia Laws 2012 Act 642 §1, p. 649 • §20-2-690(c)(8)",
    "scope": "Check individual annual progress in each required subject and at least three years of retention. Distinguish separate activity eligibility requests.",
    "edition": "Act 642 §6 • §1 applies from school year 2012–13. Effective 1 July 2012 per Assembly summary. Check later amendments to this paragraph.",
    "dateUrl": "https://www.legis.ga.gov/api/document/docs/default-source/general-statutes/2012sumdoc.pdf%3Fsfvrsn%3D77e95ae6_2#page=18"
   },
   "test": {
    "kind": "Legislation",
    "url": "https://dlg.usg.edu/record/dlg_ggpd_y-ga-bl407-b2012-bv-p1-bbk-p1-belec-p-btext",
    "cite": "Georgia Laws 2012 Act 642 §1, p. 649 • §20-2-690(c)(7)",
    "scope": "Check the end of grade 3 and intervals no longer than three years. Confirm trained consultation, a national standardised assessment and private retention. Do not create a routine score filing.",
    "edition": "Act 642 §6 • §1 applies from school year 2012–13. Effective 1 July 2012 per Assembly summary. Check later amendments to this paragraph.",
    "dateUrl": "https://www.legis.ga.gov/api/document/docs/default-source/general-statutes/2012sumdoc.pdf%3Fsfvrsn%3D77e95ae6_2#page=18"
   }
  },
  "review": {
   "timing": "Check the operative version of HB 530 §2 for the declaration. Act 642 dates apply only to the historical evidence shown below.",
   "action": "Verify the establishment date and receipt. Apply 30 days initially and 1 September for continuations. Keep physical inability confined to the instruction rule.",
   "source": "https://gadoe.org/parent-family-resources/home-school/",
   "title": "GaDOE declaration guidance • compare HB 530 §2"
  }
 },
 {
  "region": "US-KY",
  "entries": {},
  "review": {
   "timing": "Version effective 27 June 2025. Verify the applicable term under the cross-reference.",
   "action": "Confirm certification under KRS 156.160(2) before using the §158.070 calendar. Review separate attendance and scholarship obligations independently.",
   "source": "https://apps.legislature.ky.gov/LAW/STATUTES/statute.aspx?id=56395#page=1",
   "title": "KRS 158.080 • certified schools"
  }
 },
 {
  "region": "US-MI",
  "entries": {},
  "review": {
   "timing": "2026–27 manual. Verify statutory amendment dates independently of the school year.",
   "action": "Record the election under (3)(a), (3)(f) or both. For (f) alone avoid a membership filing. Check reporting for (a) and any separate service request.",
   "source": "https://legislature.mi.gov/Laws/MCL?objectName=mcl-380-1561",
   "title": "MCL 380.1561(3) and (4) • compare MDE manual"
  }
 },
 {
  "region": "US-NC",
  "entries": {},
  "review": {
   "timing": "Use the actual termination date. Distinguish the statute from the administrative processing period.",
   "action": "Confirm the last active learner, route and custodian. Notify upon termination. An individual transfer alone cannot establish school closure.",
   "source": "https://www3.ncleg.gov/EnactedLegislation/Statutes/HTML/BySection/Chapter_115C/GS_115C-552.html",
   "title": "G.S. 115C-552(b) • check route under §115C-564"
  }
 },
 {
  "region": "US-NE",
  "entries": {},
  "review": {
   "timing": "Effective 18 July 2026. Check the time of receipt and any earlier departmental release.",
   "action": "Only an authorised official should verify whether a qualifying notice is active. Check both transfer and election effects. Record no allegation details or automatic clearance.",
   "source": "https://nebraskalegislature.gov/laws/statutes.php?statute=28-711.01",
   "title": "Neb. Rev. Stat. §28-711.01"
  }
 },
 {
  "region": "US-NY",
  "entries": {},
  "review": {
   "timing": "Check the regulation in force for the instructional year. A summary cannot establish commencement.",
   "action": "Use the later of 15 August or four weeks after receipt. Confirm grade, prior-year narrative use, evaluator consent and current assessment list against the operative regulation.",
   "source": "https://www.ed.gov/birth-grade-12-education/education-choice/state-regulation-of-private-and-home-schools/new-york-state-regulation-of-private-and-home-schools",
   "title": "US Education Department summary • verify 8 NYCRR 100.10(c), (h)"
  }
 },
 {
  "region": "US-SD",
  "entries": {},
  "review": {
   "timing": "Check SL 2021 ch 76 §6 for the amendment date. Use the actual transition date.",
   "action": "Check public or nonpublic enrolment or a district move. Verify filing with the department or local district within 30 days. Treat proof of receipt as evidence and avoid annual refiling without a trigger.",
   "source": "https://sdlegislature.gov/api/Statutes/13-27-7.html?all=true",
   "title": "SDCL 13-27-7 • notification and transitions"
  }
 },
 {
  "region": "US-WI",
  "entries": {},
  "review": {
   "timing": "DPI reproduction. Check the current statute and year before relying on the reporting timetable.",
   "action": "Review 875 hours separately from the progressive curriculum and its religious qualification. Check PI-1206 filing independently. Do not infer a general hours waiver.",
   "source": "https://dpi.wi.gov/sites/default/files/imce/parental-education-options/pdf/home%20based%20statutes.pdf#page=2",
   "title": "DPI reproduction • Wis. Stat. §118.165(1)(c)–(d)"
  }
 }
]$data$::jsonb)
   as t(region text,entries jsonb,review jsonb)
 )
 select p.region,p.entries||coalesce(t.entries,'{}'::jsonb),
  case when p.finding is not null then p.finding||coalesce(t.review,'{}'::jsonb) end
 from authority_enrolment_private.provision_review_p5() p left join amendments t using(region)
$$;
revoke all on function authority_enrolment_private.provision_review() from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION authority_enrolment_private.record_regulatory(org uuid, actor uuid, data jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare region_id text:=data->>'region'; a jsonb; d text:=data->>'decision'; note_text text:=btrim(data->>'note'); n int; e jsonb:=data->'entry'; k text; field text;
begin
 if jsonb_typeof(data) is distinct from 'object' or actor is null or d is null or d not in ('review','confirm','gap','attest')
 or data-array['region','decision','note','stamp','seq','checks','entry']<>'{}'
 or jsonb_typeof(data->'note') is distinct from 'string' or length(btrim(regexp_replace(note_text,'[[:space:]]+',' ','g'))) not between 24 and 1200
 or length(note_text)>1200 then raise invalid_parameter_value;end if;
 perform pg_advisory_xact_lock(hashtextextended('knowledge:'||org::text,0));
 select x->'audit' into a from jsonb_array_elements(authority_enrolment_private.regulatory_register(org)) x
 where x->>'jurisdiction'=region_id;
 if not found or a->'stamp' is distinct from data->'stamp' or a->'seq' is distinct from data->'seq'
 then raise exception using errcode='PT409',message='The assurance record changed. Refresh.';end if;
 n:=(a->>'seq')::int;
 if d='attest' then
  if jsonb_typeof(e) is distinct from 'object' or octet_length(e::text)>6000 or
   e-array['id','kind','url','citation','edition','starts','ends','dateProof','exceptions','read']<>'{}' or
   jsonb_typeof(e->'id') is distinct from 'string' or not (a->'dossier' ? (e->>'id')) or
   e->'read' is distinct from 'true'::jsonb or coalesce(e->>'kind','') not in ('primary','guidance','policy')
   then raise invalid_parameter_value;end if;
  k:=e->>'id';
  foreach field in array array['citation','edition','dateProof','exceptions'] loop
   if jsonb_typeof(e->field) is distinct from 'string' or
    length(btrim(regexp_replace(e->>field,'[[:space:]]+',' ','g'))) not between
    (case when field in ('dateProof','exceptions') then 16 else 4 end) and 800
   then raise invalid_parameter_value;end if;
  end loop;
  -- A historical edition is a research lead. Require a primary citation for the eight replacements.
  if a#>>array['checkpoint','evidence','provisions',k,'dateUrl'] is not null and
     (e->>'kind'<>'primary' or lower(e->>'url') ~ '^https://([a-z0-9.-]+[.])?justia[.]com/')
  then raise insufficient_privilege;end if;
  if e->>'kind'='policy' then
   if (a#>>array['dossier',k,'policy']) is distinct from 'true' or e ?| array['starts','ends','url'] then raise insufficient_privilege;end if;
  else
   if jsonb_typeof(e->'url') is distinct from 'string' or length(e->>'url')>1200 or
    e->>'url' !~ '^https://[a-zA-Z0-9.-]+[.][a-zA-Z]{2,}/[^[:space:]]*$'
 or
    (e->>'kind'='guidance' and coalesce(a#>>array['checkpoint','evidence','provisions',k,'kind'],'')<>'Guidance')
    or not (e ? 'starts') then raise invalid_parameter_value;end if;
   foreach field in array array['starts','ends'] loop
    if e ? field and (jsonb_typeof(e->field) is distinct from 'string' or e->>field !~ '^[1-9][0-9]{3}-[0-9]{2}-[0-9]{2}$'
     or not isfinite((e->>field)::date)) then raise invalid_parameter_value;end if;
   end loop;
   if (e->>'ends')::date<(e->>'starts')::date then raise invalid_parameter_value;end if;
  end if;
  insert into authority_enrolment_private.provision_attestations(authority_id,region,rule_id,actor,basis,entry)
  values(org,region_id,k,actor,a->>'basis',e||jsonb_build_object('scope',note_text));
  return;
 end if;
 if data ? 'entry' then raise invalid_parameter_value;end if;
 if d in ('review','confirm') and a#>>'{checkpoint,finding}'='Verify' then
  if a#>>'{checkpoint,evidence,recheck,action}' is null or
     data#>'{checks,finding}' is distinct from 'true'::jsonb or
     length(btrim(regexp_replace(note_text,'[[:space:]]+',' ','g')))<64 then raise insufficient_privilege;end if;
 elsif data->'checks' ? 'finding' and d<>'gap' then raise invalid_parameter_value;
 end if;
 if d<>'gap' and (a->'holds'<>'[]' or (data->'checks')-'finding' is distinct from
 '{"sources":true,"dates":true,"scope":true,"exceptions":true,"controls":true}'::jsonb)
 then raise insufficient_privilege;end if;
 if d='confirm' and (exists(
  select 1 from (select distinct on (rule_id) pa.actor from authority_enrolment_private.provision_attestations pa
    where authority_id=org and region=region_id order by rule_id,event desc) contributors where contributors.actor=$2
 ) or a->>'stage'<>'Second review' or exists(select from authority_enrolment_private.regulatory_reviews
  where authority_id=org and region=region_id and seq=n and reviewer=actor)) then raise insufficient_privilege;end if;
 if d='review' and a->>'stage'='Second review' then raise insufficient_privilege;end if;
 insert into authority_enrolment_private.regulatory_reviews(authority_id,region,seq,reviewer,decision,note,evidence,stamp)
 values(org,region_id,n+1,actor,d,note_text,jsonb_build_object('checks',case when d<>'gap' then data->'checks' end,
  'finding',a#>'{checkpoint,evidence,recheck}','dossier',a->'dossier','refs',a->'refs','first_at',case when d='confirm' then a->'recorded' end,'revision',a->'revision','milestones',a->'milestones','holds',a->'holds','prior',case when d='confirm' then a->'note' end),a->>'stamp');
end $function$
;
