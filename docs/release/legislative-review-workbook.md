# Legislative review workbook • 22 December 2026

**HOLD — fictional staging only.** [Verify quarantine](../../scripts/release/verify-quarantine.sql) · [Monitor exceptions](legislative-exceptions.md)

Both verified authorities returned 63 quarantined entries, zero stageable entries and three explicit primary evidence blocks. Huon Valley had one active registrar and Wattle Bay had none. No regulatory review, provision attestation or release decision was recorded. The SQL tests the current two-authority baseline. Rerun before use. It flags changes for investigation and cannot authorise release.

In separate read-only runs, omitting New York, duplicating Alabama, setting canStage to true and substituting Eligible for Quarantined each produced INVESTIGATE. These tests check the report, not an authenticated user transaction.

## How to review

1. Select the authorised pilot. The queue below uses Huon Valley's register. Rebuild for another authority before recording any decision. Work in the authenticated register, never in this file.
2. Start with the 33 jurisdictions with a Match checkpoint, one general hold, no manual items and no reported source failures. Match describes a checkpoint, not a complete legal review. Check every rule, relevant exceptions, edition and commencement. Retain the source passage and provenance with each finding. Record unresolved issues as gaps.
3. The first registrar reviews the current evidence. A different active registrar must confirm the same revision and evidence stamp. The confirmer cannot have attested the underlying provisions on that basis. Recheck the live register after any evidence change.
4. Keep all jurisdictions quarantined pending authorisation. Alabama, New York and Wisconsin also have explicit code-level blocks in regulatory_register. Evidence alone cannot lift these. A separately reviewed change and regression tests would be needed.

## Manual evidence

The first blocker obscures overlapping tasks. Six jurisdictions show manual work first, while three more show primary evidence first. Across the nine there are 21 groups covering 54 rule references and 16 distinct URLs. Direct reading succeeded for two addresses. Indexed extracts are research leads only. Retain the existing monitor and original versions.

| Region | What the reviewer should check |
|---|---|
| GB-NIR | The [1974 instrument](https://www.legislation.gov.uk/nisr/1974/78/pdfs/nisr_19740078_en.pdf#page=2) regulation 6 separates parental notice from the principal’s certificate and register duties. Check amendments and the separate special educational needs provision before applying the text. |
| US-DE | The [department registration page](https://education.delaware.gov/families/k12/homeschools-and-private-schools/opening-a-nonpublic-school/) distinguishes registration, student enrolment and the acknowledgement used for withdrawal. Test a registered school with a child not yet enrolled. |
| US-CA | [Indexed affidavit guidance](https://www.cde.ca.gov/Sp/ps/affidavit.asp) supports annual filing. Confirm initial filing outside the annual window separately. Retain the redirect restriction. |
| US-NV | [Indexed NRS 388D](https://www.leg.state.nv.us/Division/Legal/LawLibrary/nrs/NRS-388D.html) identifies the district superintendent as recipient. Check each deadline, change event, receipt and plan independently before replacing any URL variants. |
| US-RI | The indexed statute addresses attendance, registers and subjects. Verify appeal procedures separately. Do not convert local progress practices into statewide test mandates without evidence. |
| US-TN | The indexed FAQ distinguishes independent and umbrella pathways. Verify which party keeps records, filing scope and each test grade separately. |
| US-AL | Obtain the original 1940 Title 52 §300 and trace the 1927 predecessor. The current citation and later code adoption do not establish original commencement. |
| US-NY | Obtain the operative Title 8 supplement and filings for §100.10(c) and (h). Separate annual assessment amendments from the plan timeline. The unofficial compilation cannot resolve this hold. |
| US-WI | Confirm the effective date from the original enactment and current statute. Cross-check the 875-hour clause, curriculum qualification and filing process separately. A [2025 secondary copy](https://law.justia.com/codes/wisconsin/chapter-118/section-118-165/) is a cross-check only. |

## Rule groups

| Region | Rule IDs | Direct web reader |
|---|---|---|
| GB-NIR | sa1, letter | [Opened](https://www.legislation.gov.uk/nisr/1974/78/pdfs/nisr_19740078_en.pdf#page=2) |
| GB-NIR | statement | [Unavailable](https://www.legislation.gov.uk/nisi/1996/274/part/II/crossheading/identification-and-assessment-of-children-with-special-educational-needs) |
| US-AL | term, tutor | [Unavailable](https://alison.legislature.state.al.us/code-of-alabama?section=16-28-5&tab=code-of-alabama) |
| US-CA | initial | [Unavailable](https://www.cde.ca.gov/SP/ps/affidavit.asp) |
| US-DE | opening | [Opened](https://education.delaware.gov/families/k12/homeschools-and-private-schools/opening-a-nonpublic-school/) |
| US-NV | notice_1, notice_2, notice_3 | [Unavailable](https://www.leg.state.nv.us/Division/Legal/LawLibrary/NRs/NRS-388D.html) |
| US-NV | renew, notice_4 | [Unavailable](https://www.leg.state.nv.us/Division/Legal/LawLibrary/NRs/NRS-388D.html) |
| US-NV | receipt | [Unavailable](https://www.leg.state.nv.us/Division/Legal/Lawlibrary/NRS/NRS-388D.html) |
| US-NV | subjects | [Unavailable](https://www.leg.state.nv.us/nrs/nrs-388D.html) |
| US-NY | annual | [Unavailable](https://www.regents.nysed.gov/sites/regents/files/1226brca2.pdf#page=4) |
| US-NY | attendance, hours_1, hours_2, hours_3, hours_4, hours_5, hours_6, hours_7, hours_8, hours_9, hours_10, hours_11, hours_12 | [Unavailable](https://govt.westlaw.com/nycrr/Document/I3652de29c22211ddb29d8bee567fca9f?bhcp=1&contextData=%28sc.Default%29&originationContext=documenttoc&transitionType=CategoryPageItem&viewType=FullText) |
| US-NY | plan, intent, response, revision, materials, quarterly | [Unavailable](https://govt.westlaw.com/nycrr/Document/I3652de29c22211ddb29d8bee567fca9f?bhcp=1&contextData=%28sc.Default%29&originationContext=documenttoc&transitionType=CategoryPageItem&viewType=FullText) |
| US-NY | remediation | [Unavailable](https://govt.westlaw.com/nycrr/Document/I3652de29c22211ddb29d8bee567fca9f?bhcp=1&contextData=%28sc.Default%29&originationContext=documenttoc&transitionType=CategoryPageItem&viewType=FullText) |
| US-RI | register, attendance, subjects | [Unavailable](https://webserver.rilegislature.gov/statutes/title16/16-19/16-19-2.HTM) |
| US-RI | appeal | [Unavailable](https://webserver.rilegislature.gov/statutes/title16/16-19/16-19-2.HTM) |
| US-RI | progress, tests, reports | [Unavailable](https://ride.ri.gov/media/36396/download#page=4) |
| US-TN | umbrella, duplicate | [Unavailable](https://www.tn.gov/content/dam/tn/education/nonpublic/Church-Related_Umbrella_School-Category_IV-Transcript.pdf#page=2) |
| US-TN | intent, attendance, term | [Unavailable](https://comptroller.aem.extglb.tn.gov/content/dam/tn/education/nonpublic/Home_School_FAQ.pdf#page=5) |
| US-TN | test_5, test_7, test_9 | [Unavailable](https://comptroller.aem.extglb.tn.gov/content/dam/tn/education/nonpublic/Home_School_FAQ.pdf#page=5) |
| US-WI | move, late, annual | [Unavailable](https://dpi.wi.gov/sites/default/files/imce/parental-education-options/pdf/home-faq-2020-12-final.pdf#page=3) |
| US-WI | term | [Unavailable](https://dpi.wi.gov/sites/default/files/imce/parental-education-options/pdf/home%20based%20statutes.pdf#page=1) |

## Jurisdiction checklist

The questions and references below come from the staging register. They are prompts for independent verification. Historical checkpoint labels can persist after later research. Review the current evidence before relying on any earlier finding.

### General hold only (33)

- **AU-NSW** · [lead](https://www.nsw.gov.au/education-and-training/home-schooling/requirements-home-schooling) · Match — The 12 weeks are recommended planning time. The preview correctly treats them as optional and separately describes the 15-week renewal intake.
- **AU-QLD** · [temporary](https://www.legislation.qld.gov.au/view/whole/pdf/inforce/2026-10-12/act-2006-039#page=133) · Match — The 60-day route is distinct from the 90-day decision period. The temporary request excludes the program and annual report. Do not extend this exclusion to ongoing registration.
- **AU-WA** · [moderation](https://www.legislation.wa.gov.au/legislation/prod/filestore.nsf/FileURL/mrdoc_35969.pdf/%24FILE/Proclamation%20School%20Education%20Act%201999%20-%20%5B00-00-00%5D.pdf?OpenElement=#page=1) · Match — The moderator contact uses three months from registration. Preserve the distinction between arranging the meeting and completing the evaluation.
- **GB-WLS** · [consent](https://www.legislation.gov.uk/wsi/2010/1954/pdfs/wsi_20101954_mi.pdf#page=3) · Match — Check the local authority arrangement behind the special school placement. Preserve the consent condition separately from an ordinary withdrawal letter.
- **US-AZ** · [affidavit](https://www.azleg.gov/viewdocument/?docName=http%3A%2F%2Fwww.azleg.gov%2Fars%2F15%2F00802.htm) · Match — Starting again after termination requires a fresh affidavit within 30 days. Continuing uninterrupted instruction does not create a yearly filing.
- **US-DC** · [stop](https://osse.dc.gov/publication/dc-homeschool-regulation) · Match — The 15-day lead excludes weekends and District holidays. Keep the end notification separate from the continuing annual notice.
- **US-FL** · [portfolio](https://www.flsenate.gov/Laws/Statutes/2026/1002.41) · Match — Two-year retention and inspection on 15 days of written notice are distinct from annual evaluation. Routine submission of the portfolio is unsupported.
- **US-IA** · [term_2](https://www.legis.iowa.gov/docs/code/299A.pdf#page=1) · Match — 148 days and 37 per quarter apply to CPI. Do not import the quarterly count into independent private instruction or infer a universal Form A requirement.
- **US-ID** · [subjects](https://legislature.idaho.gov/statutesrules/idstat/title33/t33ch2/sect33-202/) · Match — The school commencement age test and parent-directed instruction are represented. Confirm the period of instruction separately from the subject list.
- **US-IL** · [notice](https://www.isbe.net/Documents/Illinois-Homeschooling.pdf#page=3) · Match — Regional notification is voluntary. School withdrawal is separate. A missing voluntary form cannot establish a violation.
- **US-IN** · [term](https://www.in.gov/doe/students/homeschool-information/homeschool-help-sheet) · Match — The 180-day check credits days already attended before a midyear transfer. Do not impose a uniform daily timetable.
- **US-KS** · [teacher](https://www.ksde.gov/student-success/learning-alternatives/nonaccredited-private-schools) · Match — Competence is the relevant instructor standard. Keep duration tied to substantial equivalence and avoid a blanket certification requirement.
- **US-LA** · [renew](https://legis.la.gov/Legis/Law.aspx?d=80346) · Match — Use the later of October 1 and twelve months after initial approval for the applicable home study renewal. Keep the nonpublic school route separate.
- **US-MA** · [approval](https://www.doe.mass.edu/homeschool/) · Match — Approval belongs to the resident district for compulsory-age learners. Check its actual conditions before assigning a particular progress measure.
- **US-MD** · [portfolio](https://regs.maryland.gov/us/md/exec/comar/13A.10.01.01) · Match — Semester reviews and the three-review ceiling are distinct. The ceiling is not a target. Keep institutional supervision separate.
- **US-ME** · [continue](https://legislature.maine.gov/statutes/20-a/title20-Asec5001-A.html) · Match — September 1 continuation includes assessment and goes to local officials and the commissioner. Initial notice has a separate ten-calendar-day trigger.
- **US-MN** · [extra](https://www.revisor.mn.gov/statutes/cite/120A.22/pdf#page=4) · Match — The total battery threshold includes the 30th percentile. The one-grade-below condition is an alternative trigger for further evaluation.
- **US-MO** · [term](https://www.revisor.mo.gov/main/OneSection.aspx?bid=57174&hl=+to+135.%25u2044135.712&hlr=y&section=167.012) · Match — 400 hours at the regular location are within the 600 core hours, themselves within 1,000. Preserve the age condition and avoid adding these figures.
- **US-MT** · [subjects](https://mca.legmt.gov/bills/2025/mca/title_0200/chapter_0050/part_0010/section_0090/0200-0050-0010-0090.html) · Match — The course must cover the relevant basic subjects. Keep grade-specific time and exceptions separate from attendance record access.
- **US-ND** · [move](https://ndlegis.gov/cencode/t15-1c23.pdf#page=1) · Match — A district move uses fourteen days after residence. The ordinary start uses five days beforehand. Do not stack the two dates.
- **US-NH** · [declare](https://gc.nh.gov/rsa/html/XV/193-A/193-A-3.htm) · Match — Distinguish the withdrawal and public program triggers from the otherwise optional declaration. Do not reinstate the former assessment process.
- **US-NJ** · [subjects](https://www.nj.gov/education/safety/nontraditional/faq_homeschool.shtml) · Match — Equivalent instruction is the general test. Check any transfer paperwork separately. The benchmark does not authorise blanket approval requirements.
- **US-NM** · [initial](https://web.ped.nm.gov/wp-content/uploads/2025/01/Homeschool-Notification-Form-with-Statutes-2024-1.pdf#page=1) · Match — A new school has a 30-day trigger. August 1 applies in subsequent years. Preserve the establishment date.
- **US-OH** · [annual](https://codes.ohio.gov/ohio-revised-code/section-3321.042) · Match — August 30 follows the initial year. Keep the five-calendar-day commencement, move and withdrawal triggers separate.
- **US-OK** · [subjects](https://oklahoma.gov/education/services/school-choice/home-school.html) · Match — Good-faith equivalent instruction is the benchmark. Avoid turning a suggested daily timetable into a compulsory attendance threshold.
- **US-OR** · [test_3](https://www.oregon.gov/ode/learning-options/homeschool/pages/infoabouttesting.aspx) · Match — The standard sequence is grades 3, 5, 8 and 10. Confirm first-test timing and individual arrangements before applying the standard dates.
- **US-PA** · [filing](https://www.pa.gov/agencies/education/resources/policies-acts-and-laws/basic-education-circulars-becs/purdons-statutes/home-education-program) · Match — Initial filing precedes commencement. August 1 governs subsequent years. Do not collapse annual filing and evaluator certification into one deadline.
- **US-SC** · [association](https://www.scstatehouse.gov/code/t59c065) · Match — The third option requires an association with at least 50 members. Do not transfer the district testing process into this route.
- **US-TX** · [annual](https://tea2.tea.texas.gov/administrator-addressed-taa/taa-letters/home-schools) · Match — A specific district enquiry can prompt an assurance. The letter is not an annual reporting obligation. Keep optional learning samples private.
- **US-UT** · [receipt](https://le.utah.gov/xcode/Title53G/Chapter6/C53G-6-S204_2025050720250507.pdf#page=2) · Match — The district issues the receipt within 30 days. A late district response is not a missed family filing.
- **US-VT** · [initial](https://legislature.vermont.gov/statutes/section/16/003/00166b) · Match — Notice precedes commencement by at least ten business days. The Secretary’s acknowledgement is a separate clock following a complete submission.
- **US-WA** · [intent](https://app.leg.wa.gov/rcw/default.aspx?cite=28A.200.010) · Match — September 15 and the two-week public term alternative both appear. Do not impose a single fixed deadline on every start.
- **US-WY** · [submission](https://wyoleg.gov/Legislation/2025/HB0046) · Match — The former annual curriculum submission was removed. Preserve instruction and separately assess any funded program conditions.

### Additional checks (30)

- **AU-ACT** · [intent](https://www.act.gov.au/education-and-training/find-a-school-and-enrol/home-education-home-schooling) · Match · 1 retrieval failure(s) — The initial three months run from the certificate start. Keep the annual progress report and the renewal lead time on separate clocks.
- **AU-NT** · [notice](https://legislation.nt.gov.au/api/sitecore/Act/PDF?id=11772) · Verify · 2 retrieval failure(s) — Compare each notice trigger with its event date. Check the CEO recipient and the school-year limit independently.
- **AU-SA** · [application](https://www.education.sa.gov.au/docs/sa.gov/guide-to-home-education-in-south-australia.pdf#page=7) · Verify · 1 retrieval failure(s) — Inspect the enrolment record, written exemption and continuing conditions before accepting cessation of attendance.
- **AU-TAS** · [hep_future](https://www.legislation.tas.gov.au/view/whole/html/inforce/current/sr-2017-042) · Match · 1 retrieval failure(s) — The age threshold includes 13. Future pathways belong in the individual program. Do not turn them into a separate annual filing.
- **AU-VIC** · [annual](https://content.legislation.vic.gov.au/sites/default/files/2022-06/17-44sra009%20authorised.pdf) · Verify — Test a continuation on 30 November against a new application on the same date. Verify the distinct statutory wording.
- **GB-ENG** · [withdrawal](https://www.legislation.gov.uk/uksi/2026/1165/pdfs/uksi_20261165_en.pdf#page=1) · Verify — Identify the operative commencement instrument for the child and check special-school removal and consent conditions.
- **GB-NIR** · [sa1](https://www.eani.org.uk/parents/other-help-for-parents/educating-your-child-at-home) · Match · 1 retrieval failure(s) · manual review — The school supplies SA1. Keep the parent’s notification letter separate and check statement-specific arrangements before removal.
- **GB-SCT** · [consent](https://www.legislation.gov.uk/ukpga/1980/44/section/35) · Match · 2 retrieval failure(s) — The prior public school and authority area matter. A family that never attended a public school in that area must not automatically enter the consent route.
- **US-AK** · [parent](https://www.akleg.gov/statutesPDF/Title-14.pdf#page=186) · Verify — Confirm the instructor’s legal relationship and location. Test a non-parent provider outside the independent exemption.
- **US-AL** · [tutor](https://alison.legislature.state.al.us/code-of-alabama?section=16-28-5&tab=code-of-alabama) · Verify · manual review · Open · historical date only — Compare the page images and Code of Alabama 1940, volume 8, Title 52 §300, with §16-28-5. Record intervening amendments or continuity before assigning an operative date.
- **US-AR** · [late](https://dese.ade.arkansas.gov/Files/Home_Schools_6CARpt.33_Legal.pdf#page=3) · Verify · Commencement reconciled — Check the session effective-date table, five school days, waiver, discipline and property clearance against the withdrawal facts.
- **US-CA** · [annual](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=EDC&sectionNum=33190.) · Match · 2 retrieval failure(s) · manual review — The statutory October 1–15 window differs from portal availability. Keep late openings separate and identify the operator before assigning a filing.
- **US-CO** · [evaluation_3](https://www.cde.state.co.us/node/773) · Verify · Edition confirmed — Compare percentile 13 and 14 and a separate insufficient individual evaluation. Verify retest opportunity and the recipient of results.
- **US-CT** · [intent](https://www.cga.ct.gov/2026/act/pa/pdf/2026PA-00037-R00HB-05468-PA.pdf#page=3) · Verify · 1 retrieval failure(s) — Compare §1(c)–(e) and §2 against the failed publication. Check the 2027 and 2028 phases before nominating US-CT-PA26-37-P22. A separate registrar must confirm.
- **US-DE** · [enrolment](https://delcode.delaware.gov/title14/c027/sc01/index.html) · Match · 1 retrieval failure(s) · manual review — October 5 concerns the September count. July 31 concerns attendance. Keep both returns with the responsible nonpublic school.
- **US-GA** · [initial](https://gov.georgia.gov/document/signed-legislation/hb-530pdf/download#page=1) · Verify — Verify the establishment date, the first declaration and the recurring September deadline against the home study subsection.
- **US-HI** · [test_3](https://boe.hawaii.gov/wp-content/uploads/2024/07/12-Compulsory-Attendance-Exceptions.pdf#page=6) · Match · 1 retrieval failure(s) — Grades 3, 5, 8 and 10 have separate assessment checks. Keep yearly progress reporting independent. The working FAQ does not repair the obsolete filing link.
- **US-KY** · [term](https://apps.legislature.ky.gov/LAW/STATUTES/statute.aspx?id=56395#page=1) · Verify — Determine certification status before applying calendar requirements. Check attendance and scholarship records independently.
- **US-MI** · [report](https://www.michigan.gov/mde/-/media/Project/Websites/mde/Flexible-Learning-Options/homeschool/2026--2027-Nonpublic--Home-School-Information-Manual-v1.pdf?hash=439DCC1EC797EB5B133D432E499545AB&rev=27c66fa4f6844e6ab60d941ac4ce05d1#page=5) · Verify — Confirm the exemption elected. Compare an (f)-only household with a school also using (a) before requiring a return.
- **US-MS** · [annual](https://mdek12.org/OCSA/home-school/) · Match · 1 retrieval failure(s) — The agency gives August 15 for the regular yearly process. Refer midyear cases to the attendance officer rather than marking them late automatically.
- **US-NC** · [closure](https://www3.ncleg.gov/EnactedLegislation/Statutes/HTML/BySection/Chapter_115C/GS_115C-552.html) · Verify — Distinguish an individual transfer from school termination. Reconcile notice on termination with administrative guidance.
- **US-NE** · [late](https://www.nebraskalegislature.gov/laws/statutes.php?print=true&statute=28-711.01) · Verify — Verify notice receipt and any earlier departmental release. Check transfers and new elections separately.
- **US-NV** · [notice_2](https://www.leg.state.nv.us/App/NELIS/REL/82nd2023/DocumentViewer/RemoteURLDocument?downloadFileName=AB54_EN.pdf&remoteURL=https%3A%2F%2Fwww.leg.state.nv.us%2FSession%2F82nd2023%2FBills%2FAB%2FAB54_EN.pdf#page=14) · Match · manual review — The ten-day withdrawal limit does not displace notice before starting. A change of residence needs its own trigger.
- **US-NY** · [plan](https://govt.westlaw.com/nycrr/Document/I3652de29c22211ddb29d8bee567fca9f?bhcp=1&contextData=%28sc.Default%29&originationContext=documenttoc&transitionType=CategoryPageItem&viewType=FullText) · Verify · 2 retrieval failure(s) · manual review · Open · current regulation required — Verify the current official Title 8 supplement, emergency filings and adoption history under §100.10(c) and (h). Test August receipt and alternate-year narrative assessment before signing.
- **US-RI** · [progress](https://ride.ri.gov/sites/g/files/xkgbur806/files/Portals/0/Uploads/Documents/Students-and-Families-Great-Schools/Educational-Programming/HomeSchooling/FAQ-Home-Instruction.pdf#page=1) · Match · manual review — Agree the evaluation method with the committee. Preserve regular reporting separately from retaining results when the family agrees to testing.
- **US-SD** · [transition](https://sdlegislature.gov/api/Statutes/13-27-7.html?all=true) · Verify — Verify initial filing, district change and school enrolment clocks. Check signed or stamped proof and unchanged continuation.
- **US-TN** · [test_5](https://comptroller.aem.extglb.tn.gov/content/dam/tn/education/nonpublic/Home_School_FAQ.pdf#page=5) · Match · manual review — Independent testing covers grades 5, 7 and 9. Check school affiliation before extending this to umbrella or online arrangements.
- **US-VA** · [notice](https://law.lis.virginia.gov/vacode/title22.1/chapter14/section22.1-254.1/?preview=true&site_id=1864) · Match — August 15 is the ordinary intention date. August 1 is for progress evidence. Preserve separate rules for a midyear move or start.
- **US-WI** · [term](https://dpi.wi.gov/sites/default/files/imce/parental-education-options/pdf/home%20based%20statutes.pdf#page=2) · Verify · 3 retrieval failure(s) · manual review · Research reconciled · independent confirmation pending — Review the original scan, the commencement derivation and the scope of the term and curriculum clauses. Preserve the religious qualification. No approval or release has occurred.
- **US-WV** · [annual](https://code.wvlegislature.gov/pdf/18-8-1/#page=3) · Match — Annual assessment and three-year retention differ from June 30 filing in grades 3, 5, 8 and 11. Do not extend the filing to all years.

