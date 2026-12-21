-- 4.8P.10. Additional research only. Preserve the 4.8P.9 source ledger and all review gates.
alter function authority_enrolment_private.currency_review() rename to currency_review_p9;
create function authority_enrolment_private.currency_review() returns setof jsonb
language sql immutable set search_path='' rows 63 as $$
 with checks as materialized (
 select value e,ordinality pos from jsonb_array_elements($checks$[
{"region":"US-CA","ids":["annual"],"level":"Text","cite":"EC §33190","links":["https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=EDC&sectionNum=33190."],"note":"Annual filing by the owner or head runs from 1 to 15 October. A controlling unit can file a combined report. Portal availability is separate."},
{"region":"US-CA","ids":["initial"],"level":"Procedure","cite":"CDE opening guidance and EC §33190","links":["https://www.cde.ca.gov/SP/ps/affidavit.asp","https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=EDC&sectionNum=33190."],"note":"Confirm the first operating date and current portal instructions. The July opening rule is agency guidance, not a statutory extension."},
{"region":"US-CA","ids":["course_1","course_2"],"level":"Text","cite":"EC §§48222 and 30(a)–(d)","links":["https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=EDC&sectionNum=48222.","https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=EDC&sectionNum=30."],"note":"Full-time private day instruction requires capable teachers and public school subjects. Check §30 for bilingual and qualifying world-language instruction before treating English as exclusive."},
{"region":"US-CA","ids":["records_1","records_2"],"level":"Text","cite":"EC §§48222 and 33190(f)","links":["https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=EDC&sectionNum=48222.","https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=EDC&sectionNum=33190."],"note":"Record absences of half a day or more. Retain the course list and faculty names, addresses and qualifications. Keep filing proof separately for verification."},
{"region":"US-CA","ids":["program"],"level":"Text","cite":"EC §§48222 and 33190","links":["https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=EDC&sectionNum=48222.","https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=EDC&sectionNum=33190."],"note":"Confirm actual enrolment and the responsible operator. The attendance supervisor or board designee verifies annual filing. Verification confers no endorsement."},
{"region":"US-CA","ids":["public"],"level":"Text","cite":"EC §51747(g)(9)(A)","links":["https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=EDC&sectionNum=51747."],"note":"For this independent study route, obtain signatures before commencement for more than 15 schooldays or during the same school year for 15 or fewer. Check pupil, adult for a minor, supervisor and applicable special education signatories."},
{"region":"US-CA","ids":["tutor"],"level":"Text","cite":"EC §48224","links":["https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=EDC&sectionNum=48224."],"note":"Outside private full-time day school, check grade-specific credentials, English instruction, public subjects, at least three hours daily between 8 am and 4 pm and 175 days per calendar year."},
{"region":"US-HI","ids":["transition"],"level":"Text","cite":"HAR §§8-12-13(c), 8-12-18(b)","links":["https://boe.hawaii.gov/wp-content/uploads/2024/07/12-Compulsory-Attendance-Exceptions.pdf#page=6"],"note":"Notify the new local public school principal on transfer, including a level change involving a new school. The annual refiling exception assumes submission of the progress report."},
{"region":"US-LA","ids":["nonpublic"],"level":"Text","cite":"RS 17:232(C)–(D) and 17:221.3(B)","links":["https://www.legis.la.gov/legis/LawPrint.aspx?d=80324","https://www.legis.la.gov/legis/LawPrint.aspx?d=80279"],"note":"Check all no-support and beneficiary conditions and statutory exclusions. Qualifying schools report total attendance as of day 30. For qualifying former public K–12 pupils aged 21 or younger who have not finished grade 12, notify their former school within ten days of enrolment. Include eligible prior-year transfers."},
{"region":"US-RI","ids":["approval"],"level":"Text","cite":"RIGL §16-19-1(a)","links":["https://webserver.rilegislature.gov/Statutes/TITLE16/16-19/16-19-1.HTM"],"note":"Confirm approval by the school committee of the town of residence for the at-home route. Separate private school approval and alternative-learning procedures."},
{"region":"US-RI","ids":["register","attendance","subjects"],"level":"Indexed","cite":"RIGL §16-19-2(1)–(3)","links":["https://webserver.rilegislature.gov/statutes/title16/16-19/16-19-2.HTM","https://ride.ri.gov/media/36396/download#page=4"],"note":"Check substantially equivalent attendance, public-style registers and returns to designated recipients. Required English instruction permits additional languages. Obtain the live code section before relying on these details."},
{"region":"US-RI","ids":["appeal"],"level":"Indexed","cite":"RIGL §16-19-2","links":["https://webserver.rilegislature.gov/statutes/title16/16-19/16-19-2.HTM","https://ride.ri.gov/media/36396/download#page=4"],"note":"Check the interested resident requirement and the department hearing route for approval or refusal. Do not import the separate private school appeal procedure."},
{"region":"US-RI","ids":["progress","tests","reports"],"level":"Procedure","cite":"RIDE home instruction FAQ","links":["https://ride.ri.gov/media/36396/download#page=4"],"note":"Agree an assessment method. Retain test scores and progress reports if home testing is agreed. Confirm the designated reporting recipient and local schedule."},
{"region":"US-AL","ids":["term","tutor"],"level":"Indexed","cite":"Ala. Code §16-28-5 and School Code §303","links":["https://alison.legislature.state.al.us/code-of-alabama?section=16-28-5&tab=code-of-alabama","https://www.alabamaachieves.org/wp-content/uploads/2021/01/Packet-for-Disposing-of-School-Property.pdf#page=9"],"note":"Confirm state certification and pre-instruction filing, daily attendance and hours, 140 days and three hours within 8 am–4 pm. The historical opinion dates the whole code. Obtain §303 and its successor text to reconcile commencement."},
{"region":"US-NV","ids":["notice_1","notice_2","notice_3"],"level":"Indexed","cite":"NRS 388D.020(1)–(2)","links":["https://www.leg.state.nv.us/Division/Legal/LawLibrary/NRs/NRS-388D.html"],"note":"Check the alternative before-start, ten-day formal public withdrawal and thirty-day residency routes. Obtain the operative codification before approving overlapping events."},
{"region":"US-NV","ids":["renew","notice_4"],"level":"Indexed","cite":"NRS 388D.020(4)","links":["https://www.leg.state.nv.us/Division/Legal/LawLibrary/NRs/NRS-388D.html"],"note":"Check changed names or addresses of parent or child within 30 days. Confirm any other refiling trigger separately before imposing a recurring filing."},
{"region":"US-NV","ids":["receipt"],"level":"Indexed","cite":"NRS 388D.020(7)","links":["https://www.leg.state.nv.us/Division/Legal/Lawlibrary/NRS/NRS-388D.html"],"note":"Confirm district written acknowledgement of notification. Avoid treating receipt as curriculum approval."},
{"region":"US-NV","ids":["subjects"],"level":"Indexed","cite":"NRS 388D.050","links":["https://www.leg.state.nv.us/nrs/nrs-388D.html"],"note":"Attach the parent-determined age- and skill-appropriate plan. Confirm subject coverage without forcing every subject in every year."},
{"region":"GB-NIR","ids":["sa1","letter"],"level":"Partial","cite":"SR 1974 No. 78 reg 6(1)–(2) as made","links":["https://www.legislation.gov.uk/nisr/1974/78/pdfs/nisr_19740078_en.pdf#page=2","https://www.eani.org.uk/parents/other-help-for-parents/educating-your-child-at-home"],"note":"Notify the principal before withdrawal. The principal supplies SA1 and deletes the entry on withdrawal. Confirm amendments and the authority’s separate letter and record process. The original regulation does not specify a written parental notice."},
{"region":"GB-NIR","ids":["statement"],"level":"Partial","cite":"Education (NI) Order 1996 art 16","links":["https://www.legislation.gov.uk/nisi/1996/274/part/II/crossheading/identification-and-assessment-of-children-with-special-educational-needs","https://www.eani.org.uk/parents/other-help-for-parents/educating-your-child-at-home"],"note":"Check the statement and suitable arrangements with the authority. Confirm current amendments and the procedural referral basis before treating the referral as a statutory condition."},
{"region":"US-DE","ids":["opening"],"level":"Procedure","cite":"14 Del. C. §§2703A and 2704, DDOE opening process","links":["https://education.delaware.gov/families/k12/homeschools-and-private-schools/opening-a-nonpublic-school/","https://delcode.delaware.gov/title14/c027/sc01/index.html"],"note":"Separate school creation, student enrolment and acknowledgement from annual reporting. Confirm the withdrawal sequence with the former school."},
{"region":"US-TN","ids":["umbrella","duplicate"],"level":"Procedure","cite":"TCA §49-6-3050(a) • department transcript","links":["https://www.tn.gov/content/dam/tn/education/nonpublic/Church-Related_Umbrella_School-Category_IV-Transcript.pdf#page=2","https://comptroller.aem.extglb.tn.gov/content/dam/tn/education/nonpublic/Home_School_FAQ.pdf#page=5"],"note":"Confirm category IV enrolment, supervision and reporting with the school. Do not automatically duplicate the independent attendance return. Obtain the current code."},
{"region":"US-TN","ids":["intent","attendance","term"],"level":"Procedure","cite":"TCA §49-6-3050(b) • department FAQ","links":["https://comptroller.aem.extglb.tn.gov/content/dam/tn/education/nonpublic/Home_School_FAQ.pdf#page=5"],"note":"Confirm annual intent, qualification and health evidence, 180 days of four hours and attendance submission for the independent route. Obtain the current text and exceptions."},
{"region":"US-TN","ids":["test_5","test_7","test_9"],"level":"Procedure","cite":"TCA §49-6-3050(b)(5) • FAQ","links":["https://comptroller.aem.extglb.tn.gov/content/dam/tn/education/nonpublic/Home_School_FAQ.pdf#page=5"],"note":"Check grades 5, 7 and 9. Verify TCAP or parent-selected testing, unrelated proctor and developer-recorded nationally normed English and mathematics results for the latter."},
{"region":"US-WI","ids":["move","late","annual"],"level":"Procedure","cite":"Wis. Stat. §115.30(3) and historical DPI FAQ","links":["https://dpi.wi.gov/sites/default/files/imce/parental-education-options/pdf/home-faq-2020-12-final.pdf#page=3"],"note":"Recheck 15 October, subsequent withdrawal and district updates against current statute and portal instructions. Treat the later withdrawal recommendation separately."},
{"region":"US-WI","ids":["term"],"level":"Partial","cite":"Wis. Stat. §118.165(1)(c)–(d)","links":["https://dpi.wi.gov/sites/default/files/imce/parental-education-options/pdf/home%20based%20statutes.pdf#page=1"],"note":"The dated reproduction supports 875 hours. Obtain the current legislative text and amendment history and preserve the separate curriculum qualification."},
{"region":"US-NY","ids":["annual"],"level":"Partial","cite":"8 NYCRR 100.10(h) • 2027 regulatory agenda","links":["https://www.regents.nysed.gov/sites/regents/files/1226brca2.pdf#page=4","https://govt.westlaw.com/nycrr/Document/I3652de29c22211ddb29d8bee567fca9f?bhcp=1&contextData=%28sc.Default%29&originationContext=documenttoc&transitionType=CategoryPageItem&viewType=FullText"],"note":"The December 2026 agenda contemplates assessment list changes. It is non-binding. Check final adoption, effective date, permitted tests and narrative alternatives before any change."},
{"region":"US-NY","ids":["attendance","hours_1","hours_2","hours_3","hours_4","hours_5","hours_6","hours_7","hours_8","hours_9","hours_10","hours_11","hours_12"],"level":"Partial","cite":"8 NYCRR 100.10(f)","links":["https://govt.westlaw.com/nycrr/Document/I3652de29c22211ddb29d8bee567fca9f?bhcp=1&contextData=%28sc.Default%29&originationContext=documenttoc&transitionType=CategoryPageItem&viewType=FullText","https://www.dot.ny.gov/divisions/legal-services-division/rules"],"note":"Verify equivalent days and records, 900 hours in grades 1–6 and 990 in grades 7–12 against the official edition. Confirm partial-year treatment separately."},
{"region":"US-NY","ids":["plan","intent","response","revision","materials","quarterly"],"level":"Partial","cite":"8 NYCRR 100.10(b)–(e), (g)","links":["https://govt.westlaw.com/nycrr/Document/I3652de29c22211ddb29d8bee567fca9f?bhcp=1&contextData=%28sc.Default%29&originationContext=documenttoc&transitionType=CategoryPageItem&viewType=FullText","https://www.dot.ny.gov/divisions/legal-services-division/rules"],"note":"Check each party’s deadline, including the later of 15 August and four weeks after receipt of materials. Separate review and revision clocks and quarterly dates. Obtain the official edition."},
{"region":"US-NY","ids":["remediation"],"level":"Partial","cite":"8 NYCRR 100.10(i)","links":["https://govt.westlaw.com/nycrr/Document/I3652de29c22211ddb29d8bee567fca9f?bhcp=1&contextData=%28sc.Default%29&originationContext=documenttoc&transitionType=CategoryPageItem&viewType=FullText","https://www.dot.ny.gov/divisions/legal-services-division/rules"],"note":"Confirm the probation trigger, written plan, semester review and exit route. Missing records alone do not establish probation. Obtain the official edition."}
]$checks$::jsonb) with ordinality
 ), tasks as (select key region,value question from jsonb_each($tasks${
  "AU-NT": "Compare each notice trigger with its event date. Check the CEO recipient and the school-year limit independently.",
  "AU-SA": "Inspect the enrolment record, written exemption and continuing conditions before accepting cessation of attendance.",
  "AU-VIC": "Test a continuation on 30 November against a new application on the same date. Verify the distinct statutory wording.",
  "GB-ENG": "Identify the operative commencement instrument for the child and check special-school removal and consent conditions.",
  "US-AL": "Obtain the proclaimed School Code §303 and trace title 52 §300 through §16-28-5. Record whether the operative tutor wording changed.",
  "US-AK": "Confirm the instructor’s legal relationship and location. Test a non-parent provider outside the independent exemption.",
  "US-AR": "Check the session effective-date table, five school days, waiver, discipline and property clearance against the withdrawal facts.",
  "US-CO": "Compare percentile 13 and 14 and a separate insufficient individual evaluation. Verify retest opportunity and the recipient of results.",
  "US-CT": "Compare withdrawal in July 2027 with intent in October 2028. Check age, prior forms and deemed compliance.",
  "US-GA": "Verify the establishment date, the first declaration and the recurring September deadline against the home study subsection.",
  "US-KY": "Determine certification status before applying calendar requirements. Check attendance and scholarship records independently.",
  "US-MI": "Confirm the exemption elected. Compare an (f)-only household with a school also using (a) before requiring a return.",
  "US-NE": "Verify notice receipt and any earlier departmental release. Check transfers and new elections separately.",
  "US-NY": "Obtain current Part 100.10 and amendment history. Test an August materials receipt and an alternate-year narrative assessment. Check the 2027 agenda separately.",
  "US-NC": "Distinguish an individual transfer from school termination. Reconcile notice on termination with administrative guidance.",
  "US-SD": "Verify initial filing, district change and school enrolment clocks. Check signed or stamped proof and unchanged continuation.",
  "US-WI": "Obtain the current chapter 118 text and history. Review 875 hours separately from curriculum exceptions and the chapter 115 return."
}$tasks$::jsonb)),
 changes as (select key region,value patch from jsonb_each($changes${
  "US-CA": {
    "status": "D",
    "date": "1986-04-25",
    "citation": "EC §33190 • Stats. 1986 ch 72 §1",
    "review": "This amendment date applies to §33190 only. The October filing period is distinct from portal opening and first-year instructions. Check any consolidated filing and verify compliance under §48222.",
    "sources": [
      "https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=EDC&sectionNum=33190."
    ]
  },
  "US-HI": {
    "status": "D",
    "date": "2000-05-13",
    "citation": "HAR §§8-12-13 and 8-12-18 • amendment and compilation",
    "review": "The rules identify grades 3, 5, 8 and 10. Check principal-approved alternative evaluation and annual progress reporting. Notify the new principal upon a change of local public school.",
    "sources": [
      "https://boe.hawaii.gov/wp-content/uploads/2024/07/12-Compulsory-Attendance-Exceptions.pdf#page=6"
    ]
  },
  "US-NY": {
    "review": "Obtain current official Part 100.10 and history. Check the later of four weeks from receipt or 15 August. Exclude the historical 1988 transition and expired emergency relief. The December 2026 agenda for 2027 is non-binding. Monitor §100.10(h) for an adopted amendment before changing assessments.",
    "sources": [
      "https://www.regents.nysed.gov/sites/regents/files/1226brca2.pdf#page=4"
    ]
  }
}$changes$::jsonb))
 select x || (coalesce(patch,'{}'::jsonb)-'sources')
  || jsonb_build_object('sources',coalesce(patch->'sources','[]'::jsonb)||(x->'sources'))
  || case when question is null then '{}'::jsonb else jsonb_build_object('reviewQuestion',question) end
  || case when s.entries is null then '{}'::jsonb else jsonb_build_object('checks',s.entries,
   'manual',coalesce(s.pending,'[]'::jsonb),'checkedOn','2026-12-22') end
 from authority_enrolment_private.currency_review_p9() x
 left join tasks t on t.region=x->>'region'
 left join changes c on c.region=x->>'region'
 cross join lateral (
 select jsonb_agg(e order by pos) entries,
 jsonb_agg(jsonb_build_object('ids',e->'ids','url',e#>>'{links,0}') order by pos)
 filter(where e->>'level' is distinct from 'Text') pending
 from checks where e->>'region'=x->>'region'
 ) s
$$;
revoke all on function authority_enrolment_private.currency_review() from public,anon,authenticated,service_role;

-- Clarify published text in the preview without changing mode, route, dates or historical rows.
alter view authority_enrolment_private.preview_packs rename to preview_packs_p9;
create view authority_enrolment_private.preview_packs with(security_invoker=true) as
with edits as (select $edits${
  "US-CA/annual": {
    "basis": "EC §33190 • Annual filing by the owner or head runs from 1 to 15 October. A controlling unit can file a combined report. Portal availability is separate."
  },
  "US-CA/course_1": {
    "basis": "EC §§48222 and 30(a)–(d) • Full-time private day instruction requires capable teachers and public school subjects. Check §30 for bilingual and qualifying world-language instruction before treating English as exclusive.",
    "label": "Check full-time private education and language requirements"
  },
  "US-CA/course_2": {
    "basis": "EC §§48222 and 30(a)–(d) • Full-time private day instruction requires capable teachers and public school subjects. Check §30 for bilingual and qualifying world-language instruction before treating English as exclusive.",
    "label": "Check full-time private education and language requirements"
  },
  "US-CA/records_1": {
    "basis": "EC §§48222 and 33190(f) • Record absences of half a day or more. Retain the course list and faculty names, addresses and qualifications. Keep filing proof separately for verification. Retain the affidavit copy for the CDE process."
  },
  "US-CA/records_2": {
    "basis": "EC §§48222 and 33190(f) • Record absences of half a day or more. Retain the course list and faculty names, addresses and qualifications. Keep filing proof separately for verification. Retain the affidavit copy for the CDE process."
  },
  "US-CA/program": {
    "basis": "EC §§48222 and 33190 • Confirm actual enrolment and the responsible operator. The attendance supervisor or board designee verifies annual filing. Verification confers no endorsement."
  },
  "US-CA/public": {
    "basis": "EC §51747(g)(9)(A) • For this independent study route, obtain signatures before commencement for more than 15 schooldays or during the same school year for 15 or fewer. Check pupil, adult for a minor, supervisor and applicable special education signatories."
  },
  "US-CA/tutor": {
    "basis": "EC §48224 • Outside private full-time day school, check grade-specific credentials, English instruction, public subjects, at least three hours daily between 8 am and 4 pm and 175 days per calendar year."
  },
  "US-HI/transition": {
    "basis": "HAR §§8-12-13(c), 8-12-18(b) • Notify the new local public school principal on transfer, including a level change involving a new school. The annual refiling exception assumes submission of the progress report."
  },
  "US-LA/nonpublic": {
    "basis": "RS 17:232(C)–(D) and 17:221.3(B) • Check all no-support and beneficiary conditions and statutory exclusions. Qualifying schools report total attendance as of day 30. For qualifying former public K–12 pupils aged 21 or younger who have not finished grade 12, notify their former school within ten days of enrolment. Include eligible prior-year transfers. Use the state reporting process and confirm the applicable category before submitting.",
    "label": "Check nonpublic school reporting and transfer notices"
  },
  "US-RI/approval": {
    "basis": "RIGL §16-19-1(a) • Confirm approval by the school committee of the town of residence for the at-home route. Separate private school approval and alternative-learning procedures."
  },
  "GB-NIR/letter": {
    "label": "Notify the principal and retain the deregistration letter",
    "basis": "Regulation 6(1) as made calls for prior notification. The written letter is part of the Education Authority process. Verify current amendments. The principal handles SA1."
  }
}$edits$::jsonb delta)
select p.profile,p.revision,p.jurisdiction,p.pathway,p.zone,p.valid_from,p.valid_until,p.source,p.source_url,
case when p.revision=1 and p.profile in ('US-CA','US-HI','US-RI','US-LA','GB-NIR') then
 (select jsonb_agg(r||coalesce(delta->(p.profile||'/'||(r->>'id')),'{}'::jsonb) order by pos)
 from jsonb_array_elements(p.rules) with ordinality t(r,pos))
else p.rules end rules from authority_enrolment_private.preview_packs_p9 p cross join edits;
revoke all on authority_enrolment_private.preview_packs from public,anon,authenticated,service_role;
