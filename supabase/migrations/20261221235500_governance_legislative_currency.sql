-- 4.8P.8. Research at the selected statutory checkpoint, never a reviewer decision.
-- The checkpoint forms part of the evidence basis. A change invalidates old signatures.
-- Manual entries record direct retrieval gaps only. Alternative links are research leads.
create function authority_enrolment_private.currency_review() returns setof jsonb
language sql immutable set search_path='' rows 63 as $$
 select value from jsonb_array_elements($matrix$[
 {
  "region": "AU-ACT",
  "rule": "intent",
  "status": "G",
  "citation": "ACT registration guidance",
  "review": "Count three months from the registration start for the initial Statement of Intent. Keep renewal and first registration distinct.",
  "date": null,
  "sources": [
   "https://www.act.gov.au/education-and-training/find-a-school-and-enrol/home-education-home-schooling"
  ],
  "manual": []
 },
 {
  "region": "AU-NSW",
  "rule": "lead",
  "status": "G",
  "citation": "NSW registration guidance",
  "review": "Twelve weeks is recommended processing time. Do not use it as a statutory cut-off or permission to commence.",
  "date": null,
  "sources": [
   "https://www.nsw.gov.au/education-and-training/home-schooling/requirements-home-schooling/fact-sheets/how-to-apply"
  ],
  "manual": []
 },
 {
  "region": "AU-NT",
  "rule": "notice",
  "status": "D",
  "citation": "Education Act 2015 ss 2(1), 48 • Part 4",
  "review": "Section 48 falls outside the delayed Part 3, Part 6 and Part 7 commencements. Use separate 14-day written notice checks for cessation, school enrolment and changed application details. The November 2026 consolidation is not the start date.",
  "date": "2016-01-01",
  "sources": [
   "https://legislation.nt.gov.au/en/Bills/Education-Bill-2015-S-142?format=assented",
   "https://legislation.nt.gov.au/api/sitecore/Act/PDF?id=11772#page=37"
  ],
  "manual": []
 },
 {
  "region": "AU-QLD",
  "rule": "temporary",
  "status": "T",
  "citation": "Education (General Provisions) Act 2006 s 207(2)–(4) • October 2026 text",
  "review": "Start the 60 days on giving the provisional registration notice. Keep the separate substantive registration application and its timing distinct.",
  "date": null,
  "sources": [
   "https://www.legislation.qld.gov.au/view/whole/pdf/inforce/2026-10-12/act-2006-039#page=133"
  ],
  "manual": []
 },
 {
  "region": "AU-SA",
  "rule": "application",
  "status": "D",
  "citation": "Education and Children’s Services Act 2019 s 133, Sch 1 cl 30 • Gazette 11 June 2020 p 3305",
  "review": "The Act commenced on proclamation. Prior s 81A exemptions may continue on existing conditions. Check the individual written notice for dates, conditions, revocation and whether it covers attendance or enrolment. An application alone changes neither.",
  "date": "2020-07-01",
  "sources": [
   "https://www.legislation.sa.gov.au/_legislation-documents/lz/c/a/education-and-childrens-services-act-2019/current/2019.19.auth.pdf#page=101",
   "https://www.legislation.sa.gov.au/_legislation-documents/lz/c/a/education-and-childrens-services-act-2019/current/2019.19.auth.pdf#page=115"
  ],
  "manual": []
 },
 {
  "region": "AU-TAS",
  "rule": "hep_future",
  "status": "D",
  "citation": "Education Regulations 2017 r 2, Sch 1 cl 10",
  "review": "The instrument took effect in 2017. Apply the future pathways requirement once the child reaches 13. Check the version applicable to the programme period.",
  "date": "2017-07-10",
  "sources": [
   "https://www.legislation.tas.gov.au/view/whole/html/inforce/current/sr-2017-042"
  ],
  "manual": []
 },
 {
  "region": "AU-VIC",
  "rule": "annual",
  "status": "D",
  "citation": "Education and Training Reform Regulations 2017 rr 72(2), 78 • v009",
  "review": "Regulation 3 commenced the instrument in 2017. Version 009 applies from 28 June 2022. Regulation 78 requires written notice before 30 November, while r 72(2) allows school-year applications by 30 November. Verify delivery and any relief before a late decision.",
  "date": "2017-06-25",
  "sources": [
   "https://content.legislation.vic.gov.au/sites/default/files/2022-06/17-44sra009%20authorised.pdf#page=75",
   "https://www.legislation.vic.gov.au/in-force/statutory-rules/education-and-training-reform-regulations-2017/009",
   "https://www2.vrqa.vic.gov.au/register-home-educate"
  ],
  "manual": []
 },
 {
  "region": "AU-WA",
  "rule": "moderation",
  "status": "G",
  "citation": "WA Education • moderator responsibilities",
  "review": "Arrange the first evaluation within three months of registration. Do not restart the initial window at every later review.",
  "date": null,
  "sources": [
   "https://www.education.wa.edu.au/home-educator-responsibilities-and-registration"
  ],
  "manual": [
   {
    "ids": [
     "annual"
    ],
    "url": "https://www.legislation.wa.gov.au/legislation/prod/filestore.nsf/FileURL/mrdoc_49345.pdf/%24FILE/School%20Education%20Act%201999%20-%20%5B04-l0-00%5D.pdf?OpenElement=#page=74"
   },
   {
    "ids": [
     "leaving",
     "new_year",
     "application"
    ],
    "url": null
   }
  ]
 },
 {
  "region": "GB-ENG",
  "rule": "withdrawal",
  "status": "P",
  "citation": "SI 2024/208 rr 1, 9(2) • 2026 Act ss 37, 38, 78",
  "review": "The date applies to the pupil register regulations only. For a compulsory-age pupil placed in a special school by a local authority, check r 9(2)(a) grounds, consent or a Secretary of State direction after refusal. Sections 37 and 38 show limited commencement at assent. No general register deadline was established. Check later orders before activation.",
  "date": "2024-08-19",
  "sources": [
   "https://www.legislation.gov.uk/uksi/2024/208/regulation/9/made",
   "https://www.legislation.gov.uk/uksi/2024/208/regulation/1/made",
   "https://www.legislation.gov.uk/ukpga/2026/21/section/37",
   "https://www.legislation.gov.uk/ukpga/2026/21/section/38"
  ],
  "manual": []
 },
 {
  "region": "GB-NIR",
  "rule": "sa1",
  "status": "G",
  "citation": "Education Authority • elective home education",
  "review": "SA1 belongs to the school and authority record process. Keep the parental letter separate. Do not invent a family SA1 deadline.",
  "date": null,
  "sources": [
   "https://www.eani.org.uk/parents/other-help-for-parents/educating-your-child-at-home"
  ],
  "manual": [
   {
    "ids": [
     "sa1",
     "letter",
     "statement"
    ],
    "url": null
   }
  ]
 },
 {
  "region": "GB-SCT",
  "rule": "consent",
  "status": "G",
  "citation": "Scottish Government • withdrawal guidance",
  "review": "Check whether withdrawal from a public school roll requires consent. Do not treat the absence of prior school enrolment as a withdrawal.",
  "date": null,
  "sources": [
   "https://www.gov.scot/binaries/content/documents/govscot/publications/advice-and-guidance/2025/01/home-education-guidance-2/documents/home-education-guidance/home-education-guidance/govscot%3Adocument/home-education-guidance.pdf#page=18"
  ],
  "manual": []
 },
 {
  "region": "GB-WLS",
  "rule": "consent",
  "status": "G",
  "citation": "Welsh Government • elective home education paras 2.10–2.11",
  "review": "Separate ordinary written notification from a local-authority special-school placement. Check consent or a Welsh Ministers direction after refusal. England’s commencement dates cannot establish Welsh duties.",
  "date": null,
  "sources": [
   "https://www.gov.wales/sites/default/files/publications/2023-10/elective-home-education-guidance-oct-2023.pdf#page=8"
  ],
  "manual": [
   {
    "ids": [
     "aln"
    ],
    "url": "https://www.legislation.gov.uk/anaw/2018/2/part/2/chapter/2/crossheading/preparing-and-maintaining-individual-development-plans/2021-09-01?view=plain"
   }
  ]
 },
 {
  "region": "US-AK",
  "rule": "parent",
  "status": "D",
  "citation": "AS 14.30.010(b)(12) • SLA 1997 ch 68 §1",
  "review": "The new paragraph remains in the Title 14 compilation. Check home instruction by the parent or legal guardian. Reassess a provider change rather than importing the independent exception into a district programme.",
  "date": "1997-09-02",
  "sources": [
   "https://www.akleg.gov/statutesPDF/Title-14.pdf#page=187",
   "https://www.akleg.gov/pdf/billfiles/SLAs/SLA%201997/CH%2068%20SLA%201997.pdf#page=2"
  ],
  "manual": [
   {
    "ids": [
     "parent"
    ],
    "url": null
   }
  ]
 },
 {
  "region": "US-AL",
  "rule": "tutor",
  "status": "T",
  "citation": "Ala. Code §16-28-5 and Act 2014-245 §4",
  "review": "The tutor section traces to earlier school codes. The 1 July 2014 amendments to §§16-28-1 and 16-28-7 do not establish the commencement of §16-28-5. Check certification and filing before teaching, then the separate provider reports. Do not apply that schedule to church schools.",
  "date": null,
  "sources": [
   "https://alison.legislature.state.al.us/code-of-alabama?section=16-28-5&tab=code-of-alabama",
   "https://alison.legislature.state.al.us/files/pdf/SearchableInstruments/2014RS/PrintFiles/SB38-Enr.pdf#page=6",
   "https://alaleg.gov/lsa/legal-division/publications/summaries-2014-general-acts"
  ],
  "manual": [
   {
    "ids": [
     "term"
    ],
    "url": null
   },
   {
    "ids": [
     "tutor"
    ],
    "url": "https://alison.legislature.state.al.us/code-of-alabama?section=16-28-5&tab=code-of-alabama"
   }
  ]
 },
 {
  "region": "US-AR",
  "rule": "late",
  "status": "T",
  "citation": "6 CAR §§33-103–104 • HB1490 history",
  "review": "HB1490 died in committee on 5 May 2025. It did not repeal the property condition. Keep waiver, discipline and property checks separate from the five-school-day interval. A district move during the year uses 30 calendar days from residency.",
  "date": null,
  "sources": [
   "https://codeofarrules.arkansas.gov/Rules/Rule?chapterID=47&levelType=section&partID=237&sectionID=23640&subChapterID=58&subPartID=3853&titleID=6",
   "https://codeofarrules.arkansas.gov/Rules/Rule?chapterID=47&levelType=section&partID=237&sectionID=23641&subChapterID=58&subPartID=3853&titleID=6",
   "https://arkleg.state.ar.us/Bills/Detail?ddBienniumSession=2025%2F2025R&id=HB1490"
  ],
  "manual": []
 },
 {
  "region": "US-AZ",
  "rule": "affidavit",
  "status": "T",
  "citation": "A.R.S. §15-802(B)(2), (C)",
  "review": "The 30-day affidavit window follows a start or resumption after termination. Uninterrupted instruction does not trigger annual refiling.",
  "date": null,
  "sources": [
   "https://www.azleg.gov/viewdocument/?docName=http%3A%2F%2Fwww.azleg.gov%2Fars%2F15%2F00802.htm"
  ],
  "manual": []
 },
 {
  "region": "US-CA",
  "rule": "annual",
  "status": "G",
  "citation": "Education Code §33190 • CDE filing service",
  "review": "Separate availability of the electronic form from the 1–15 October statutory filing period. Check the first operating date for a later opening.",
  "date": null,
  "sources": [
   "https://www.cde.ca.gov/Sp/ps/affidavit.asp"
  ],
  "manual": [
   {
    "ids": [
     "annual"
    ],
    "url": null
   },
   {
    "ids": [
     "tutor",
     "initial",
     "program",
     "course_1",
     "course_2",
     "records_1",
     "records_2"
    ],
    "url": null
   },
   {
    "ids": [
     "public"
    ],
    "url": null
   }
  ]
 },
 {
  "region": "US-CO",
  "rule": "evaluation_3",
  "status": "V",
  "citation": "C.R.S. §22-33-104.5(3)(f), (5) • historical statute and staff brief",
  "review": "CDE’s unofficial reprint preserves a retest before placement action at or below percentile 13. The staff brief omits this step. Keep the qualified evaluation route separate and check the official code before acting.",
  "date": null,
  "sources": [
   "https://ed.cde.state.co.us/choice/homeschool-law",
   "https://content.leg.colorado.gov/sites/default/files/r25-570-school-choice-in-colorado-issue-brief-accessible.pdf#page=2",
   "https://content.leg.colorado.gov/sites/default/files/images/olls/crs2016-title-22.pdf#page=622"
  ],
  "manual": [
   {
    "ids": [
     "evaluation_3",
     "evaluation_5",
     "evaluation_7",
     "evaluation_9",
     "evaluation_11"
    ],
    "url": "https://ed.cde.state.co.us/choice/homeschool-law"
   },
   {
    "ids": [
     "term",
     "records"
    ],
    "url": "https://ed.cde.state.co.us/choice/homeschool-law"
   }
  ]
 },
 {
  "region": "US-CT",
  "rule": "intent",
  "status": "P",
  "citation": "PA 26-37 §§1–2 • CGS §10-184(c)–(e)",
  "review": "Section 2 starts the agency form duty in 2026. Public withdrawal changes start 1 July 2027. Annual intent starts with the school year beginning 1 July 2028, by 1 October for covered cases. Check age, prior filings, options, deemed compliance and midyear events. No early family deadline.",
  "date": "2026-07-01",
  "sources": [
   "https://cga.ct.gov/2026/ACT/PA/PDF/2026PA-00037-R00HB-05468-PA.PDF#page=5",
   "https://prdext3.cga.ct.gov/2026/ACT/PA/PDF/2026PA-00037-R00HB-05468-PA.PDF#page=3"
  ],
  "manual": [
   {
    "ids": [
     "intent",
     "withdraw",
     "clearance"
    ],
    "url": "https://www.cga.ct.gov/2026/act/pa/pdf/2026PA-00037-R00HB-05468-PA.pdf#page=5"
   }
  ]
 },
 {
  "region": "US-DC",
  "rule": "stop",
  "status": "T",
  "citation": "5-E DCMR 5203.2",
  "review": "Give written discontinuation notice 15 days in advance excluding weekends and District holidays. Do not substitute the annual renewal date.",
  "date": null,
  "sources": [
   "https://osse.dc.gov/sites/default/files/dc/sites/osse/publication/attachments/DCMR%205200%20Homeschooling.pdf#page=3"
  ],
  "manual": []
 },
 {
  "region": "US-DE",
  "rule": "enrolment",
  "status": "G",
  "citation": "Delaware nonpublic-school reporting • 14 Del. C. §2704",
  "review": "Separate the last school day of September enrolment snapshot and the 5 October filing from the July attendance report.",
  "date": null,
  "sources": [
   "https://education.delaware.gov/?page_id=5627"
  ],
  "manual": [
   {
    "ids": [
     "enrolment",
     "attendance"
    ],
    "url": "https://education.delaware.gov/?page_id=5627"
   },
   {
    "ids": [
     "opening"
    ],
    "url": "https://education.delaware.gov/?page_id=5627"
   }
  ]
 },
 {
  "region": "US-FL",
  "rule": "portfolio",
  "status": "T",
  "citation": "Fla. Stat. §1002.41(1)(d)–(e) • 2026 edition",
  "review": "Preserve the portfolio for two years. Inspection on 15 days’ written notice is a separate conditional event, not an annual upload.",
  "date": null,
  "sources": [
   "https://www.flsenate.gov/Laws/Statutes/2026/1002.41"
  ],
  "manual": []
 },
 {
  "region": "US-GA",
  "rule": "initial",
  "status": "D",
  "citation": "Ga. Laws 2019 Act 224 §2 • OCGA §20-2-690(c)(1) • 2026 SB179",
  "review": "The declaration amendment uses 30 days after establishment and 1 September thereafter. SB179 revises (b)(3) for private schools. Do not transfer that amendment to home study under (c)(5), (7) or (8). Keep the physical inability exception separate from filing.",
  "date": "2019-07-01",
  "sources": [
   "https://gov.georgia.gov/document/signed-legislation/hb-530pdf/download#page=1",
   "https://www.legis.ga.gov/api/document/docs/default-source/general-statutes/19sumdoc.pdf#page=23",
   "https://gov.georgia.gov/document/2026-signed-legislation/sb-179/download#page=9",
   "https://gadoe.org/parent-family-resources/home-school/"
  ],
  "manual": [
   {
    "ids": [
     "renew",
     "initial"
    ],
    "url": null
   }
  ]
 },
 {
  "region": "US-HI",
  "rule": "test_3",
  "status": "G",
  "citation": "HIDOE home school guidelines • testing",
  "review": "Check grade 3, 5, 8 and 10 testing separately from the annual progress submission. Verify accepted test and school arrangements.",
  "date": null,
  "sources": [
   "https://hawaiipublicschools.org/wp-content/uploads/Homeschool-Guidelines.pdf#page=6"
  ],
  "manual": [
   {
    "ids": [
     "transition"
    ],
    "url": "https://hawaiipublicschools.org/wp-content/uploads/Homeschool-Guidelines.pdf#page=6"
   }
  ]
 },
 {
  "region": "US-IA",
  "rule": "term_2",
  "status": "T",
  "citation": "Iowa Code §299A.1",
  "review": "Check the competent private instruction route before applying 148 days with 37 per quarter. Distinguish independent private instruction.",
  "date": null,
  "sources": [
   "https://www.legis.iowa.gov/docs/code/299A.pdf#page=1"
  ],
  "manual": []
 },
 {
  "region": "US-ID",
  "rule": "subjects",
  "status": "T",
  "citation": "Idaho Code §33-202",
  "review": "Apply the age and school-year conditions before comparing subjects commonly taught in public schools. Do not require a specific curriculum solely from this clause.",
  "date": null,
  "sources": [
   "https://legislature.idaho.gov/statutesrules/idstat/title33/t33ch2/sect33-202/"
  ],
  "manual": [
   {
    "ids": [
     "subjects"
    ],
    "url": "https://legislature.idaho.gov/statutesrules/idstat/title33/t33ch2/sect33-202/"
   }
  ]
 },
 {
  "region": "US-IL",
  "rule": "notice",
  "status": "G",
  "citation": "ISBE homeschooling guidance",
  "review": "Regional notification is described as voluntary. Keep any school withdrawal steps separate from registration.",
  "date": null,
  "sources": [
   "https://www.isbe.net/Documents/Illinois-Homeschooling.pdf#page=3"
  ],
  "manual": []
 },
 {
  "region": "US-IN",
  "rule": "term",
  "status": "G",
  "citation": "Indiana DOE homeschool help sheet",
  "review": "Count prior school attendance for a midyear transfer against the 180-day year. Do not restart the full count on transfer.",
  "date": null,
  "sources": [
   "https://www.in.gov/doe/students/homeschool-information/homeschool-help-sheet"
  ],
  "manual": []
 },
 {
  "region": "US-KS",
  "rule": "teacher",
  "status": "G",
  "citation": "KSDE nonaccredited private schools",
  "review": "Check instructor competence independently of school registration. Do not infer a specific teacher credential from this guidance.",
  "date": null,
  "sources": [
   "https://www.ksde.gov/student-success/learning-alternatives/nonaccredited-private-schools"
  ],
  "manual": []
 },
 {
  "region": "US-KY",
  "rule": "term",
  "status": "D",
  "citation": "KRS 158.080 • 2025 Ky. Acts ch 113 §2 and reviser’s note",
  "review": "The 2025 renumbering points to 156.160(2). Establish certification before importing the 158.070 calendar. Examine 159.030 attendance exemptions and separate records duties before setting a numerical minimum.",
  "date": "2025-06-27",
  "sources": [
   "https://apps.legislature.ky.gov/LAW/STATUTES/statute.aspx?id=56395#page=1",
   "https://apps.legislature.ky.gov/law/statutes/statute.aspx?id=53714#page=1",
   "https://apps.legislature.ky.gov/law/statutes/statute.aspx?id=3631"
  ],
  "manual": []
 },
 {
  "region": "US-LA",
  "rule": "renew",
  "status": "T",
  "citation": "La. R.S. 17:236.1",
  "review": "Use the later of 1 October or twelve months from initial approval for the specified renewal. Preserve the actual approval date.",
  "date": null,
  "sources": [
   "https://legis.la.gov/Legis/Law.aspx?d=80346"
  ],
  "manual": [
   {
    "ids": [
     "term"
    ],
    "url": null
   },
   {
    "ids": [
     "nonpublic"
    ],
    "url": null
   }
  ]
 },
 {
  "region": "US-MA",
  "rule": "approval",
  "status": "G",
  "citation": "Massachusetts DESE home schooling guidance",
  "review": "Check advance approval in the resident district during compulsory age. Reassess local conditions after a move.",
  "date": null,
  "sources": [
   "https://www.doe.mass.edu/homeschool/"
  ],
  "manual": []
 },
 {
  "region": "US-MD",
  "rule": "portfolio",
  "status": "D",
  "citation": "COMAR 13A.10.01.01 D–F",
  "review": "Regulations replaced 27 July 1987. The date shown is the .01E amendment (46:16 Md. R. 689). Use semester-end review at mutually agreeable times for the local portfolio route. Observe the three-review cap and separate permitted college transcripts from ordinary portfolio evidence.",
  "date": "2019-08-12",
  "sources": [
   "https://regs.maryland.gov/us/md/exec/comar/13A.10.01.01",
   "https://regs.maryland.gov/us/md/exec/comar/13A.10/index.full.html"
  ],
  "manual": []
 },
 {
  "region": "US-ME",
  "rule": "continue",
  "status": "T",
  "citation": "20-A M.R.S. §5001-A(3)(A)(4)(b)",
  "review": "The 1 September continuation letter includes an annual assessment. Do not substitute that date for the first notice.",
  "date": null,
  "sources": [
   "https://legislature.maine.gov/statutes/20-a/title20-Asec5001-A.html"
  ],
  "manual": []
 },
 {
  "region": "US-MI",
  "rule": "report",
  "status": "G",
  "citation": "MCL 380.1561(3)–(4) and MDE 2026–27 reporting",
  "review": "MDE confirms no nonpublic membership report for (f) alone. Assess a combined election and any separate service request on their own facts. The manual year does not establish statutory commencement.",
  "date": null,
  "sources": [
   "https://www.michigan.gov/mde/services/flexible-learning/options/nonpub-home/home-school-information/exemption-f-home-school",
   "https://legislature.mi.gov/Laws/MCL?objectName=mcl-380-1561"
  ],
  "manual": []
 },
 {
  "region": "US-MN",
  "rule": "extra",
  "status": "T",
  "citation": "Minn. Stat. §120A.22 subd 11(c) • 2026 edition",
  "review": "Check total battery at or below percentile 30 or performance one grade below age peers. Additional evaluation is distinct from the ordinary assessment.",
  "date": null,
  "sources": [
   "https://www.revisor.mn.gov/statutes/cite/120A.22/pdf#page=4"
  ],
  "manual": []
 },
 {
  "region": "US-MO",
  "rule": "term",
  "status": "D",
  "citation": "RSMo §167.012(2)–(3) • current version",
  "review": "Apply the nested 1,000, 600 and 400 hours to the ordinary route only. Subsection 2 does not apply from age 16. Other attendance obligations require separate analysis.",
  "date": "2025-08-28",
  "sources": [
   "https://www.revisor.mo.gov/main/OneSection.aspx?bid=57174&hl=+to+135.%25u2044135.712&hlr=y&section=167.012"
  ],
  "manual": []
 },
 {
  "region": "US-MS",
  "rule": "annual",
  "status": "G",
  "citation": "Mississippi Department of Education • annual enrolment",
  "review": "The stated annual date is 15 August. Check later starts with the attendance officer before inferring a missed filing.",
  "date": null,
  "sources": [
   "https://mdek12.org/OCSA/home-school/"
  ],
  "manual": [
   {
    "ids": [
     "annual"
    ],
    "url": "https://mdek12.org/OCSA/home-school/"
   },
   {
    "ids": [
     "program",
     "transfer"
    ],
    "url": "https://www.mdek12.org/sites/default/files/documents/OAE/OCSA/Docs/home-school---ms-code-37-13-91%20%281%29.pdf#page=1"
   }
  ]
 },
 {
  "region": "US-MT",
  "rule": "subjects",
  "status": "T",
  "citation": "MCA §20-5-109(2)(d) • 2025 compilation",
  "review": "Check the organised course against the basic instructional programme under §20-7-111. A code edition year is not the start of the obligation.",
  "date": null,
  "sources": [
   "https://mca.legmt.gov/bills/2025/mca/title_0200/chapter_0050/part_0010/section_0090/0200-0050-0010-0090.html"
  ],
  "manual": []
 },
 {
  "region": "US-NC",
  "rule": "closure",
  "status": "D",
  "citation": "1987 session (1988) Laws ch 891 §2 • G.S. 115C-564, 552(b), 560(b)",
  "review": "The home school framework took effect on ratification in 1988. Both elected routes require notice upon termination. Treat the DNPE 30-day process as administrative guidance. A transfer alone need not end the school.",
  "date": "1988-06-20",
  "sources": [
   "https://www.ncleg.gov/EnactedLegislation/SessionLaws/HTML/1987-1988/SL1987-891.html",
   "https://www.ncleg.gov/EnactedLegislation/Statutes/HTML/BySection/Chapter_115C/GS_115C-564.html",
   "https://www3.ncleg.gov/EnactedLegislation/Statutes/HTML/BySection/Chapter_115C/GS_115C-552.html",
   "https://ncleg.gov/EnactedLegislation/Statutes/HTML/BySection/Chapter_115C/GS_115C-560.html"
  ],
  "manual": [
   {
    "ids": [
     "term"
    ],
    "url": "https://ncleg.gov/EnactedLegislation/Statutes/HTML/BySection/Chapter_115C/GS_115C-548.html"
   }
  ]
 },
 {
  "region": "US-ND",
  "rule": "move",
  "status": "T",
  "citation": "NDCC §15.1-23-02",
  "review": "Separate at least five days before starting from within 14 days after establishing district residence. Preserve subsequent annual filing.",
  "date": null,
  "sources": [
   "https://ndlegis.gov/cencode/t15-1c23.pdf#page=1"
  ],
  "manual": []
 },
 {
  "region": "US-NE",
  "rule": "late",
  "status": "D",
  "citation": "LB937 §2 • Neb. Rev. Stat. §§28-711.01 and 79-1601",
  "review": "An active qualifying notice affects both transfer and new elections for 14 days after receipt or until earlier departmental notice. Apply the specific immediate notification rule in subsection (3). Keep the confidential notice outside this register. No inferred clearance.",
  "date": "2026-07-18",
  "sources": [
   "https://nebraskalegislature.gov/laws/statutes.php?statute=28-711.01",
   "https://www.nebraskalegislature.gov/laws/statutes.php?statute=79-1601",
   "https://nebraskalegislature.gov/laws/statutes.php?print=true&statute=28-711.01"
  ],
  "manual": []
 },
 {
  "region": "US-NH",
  "rule": "declare",
  "status": "D",
  "citation": "RSA 193-A:3 • 2026 ch 297 §3",
  "review": "A declaration is optional except on withdrawal from a public school or access under RSA 193:1-c. Section 193-A:6 was repealed by ch 297 §10, I. Do not renew the former annual evaluation.",
  "date": "2026-07-01",
  "sources": [
   "https://gc.nh.gov/rsa/html/XV/193-A/193-A-3.htm",
   "https://gc.nh.gov/rsa/html/XV/193-A/193-A-6.htm"
  ],
  "manual": [
   {
    "ids": [
     "privacy",
     "calendar"
    ],
    "url": "https://gc.nh.gov/rsa/html/XV/193-A/193-A-mrg.htm"
   },
   {
    "ids": [
     "evaluation"
    ],
    "url": null
   },
   {
    "ids": [
     "choice",
     "declare"
    ],
    "url": null
   }
  ]
 },
 {
  "region": "US-NJ",
  "rule": "subjects",
  "status": "G",
  "citation": "NJDOE • N.J.S.A. 18A:38-25",
  "review": "Check equivalent instruction elsewhere under the compulsory education provision. Do not convert equivalence into a prescribed district curriculum.",
  "date": null,
  "sources": [
   "https://www.nj.gov/education/safety/nontraditional/faq_homeschool.shtml"
  ],
  "manual": []
 },
 {
  "region": "US-NM",
  "rule": "initial",
  "status": "G",
  "citation": "NMPED notification form • §22-1-2.1",
  "review": "Measure the initial 30 days from establishment. Review continuing-year notice separately.",
  "date": null,
  "sources": [
   "https://web.ped.nm.gov/wp-content/uploads/2025/01/Homeschool-Notification-Form-with-Statutes-2024-1.pdf#page=1"
  ],
  "manual": []
 },
 {
  "region": "US-NV",
  "rule": "notice_2",
  "status": "T",
  "citation": "NRS 388D.020",
  "review": "Require notice before beginning and check the ten-day limit from formal public withdrawal. A move into Nevada is a separate trigger.",
  "date": null,
  "sources": [
   "https://www.leg.state.nv.us/Division/Legal/LawLibrary/nrs/NRS-388D.html"
  ],
  "manual": [
   {
    "ids": [
     "renew",
     "notice_1",
     "notice_3",
     "notice_4"
    ],
    "url": null
   },
   {
    "ids": [
     "receipt"
    ],
    "url": "https://www.leg.state.nv.us/Division/Legal/LawLibrary/NRs/NRS-388D.html"
   },
   {
    "ids": [
     "subjects"
    ],
    "url": "https://www.leg.state.nv.us/nrs/NRS-388D.html"
   },
   {
    "ids": [
     "notice_2"
    ],
    "url": "https://www.leg.state.nv.us/Division/Legal/LawLibrary/nrs/NRS-388D.html"
   }
  ]
 },
 {
  "region": "US-NY",
  "rule": "plan",
  "status": "V",
  "citation": "8 NYCRR 100.10(c)(2), (h) • unofficial compilation and NYSED",
  "review": "Use the later of four weeks after receipt or 15 August. The 15 September 1988 transition was for 1988–89 only. Check current assessment alternatives and evaluator consent. The Regents’ emergency assessment relief for 2019–20 and 2020–21 does not support a current waiver.",
  "date": null,
  "sources": [
   "https://govt.westlaw.com/nycrr/Document/I3652de29c22211ddb29d8bee567fca9f?bhcp=1&contextData=%28sc.Default%29&originationContext=documenttoc&transitionType=CategoryPageItem&viewType=FullText",
   "https://www.nysed.gov/nonpublic-schools/home-instruction",
   "https://www.regents.nysed.gov/sites/regents/files/721brca7.pdf#page=2"
  ],
  "manual": [
   {
    "ids": [
     "attendance",
     "remediation"
    ],
    "url": "https://govt.westlaw.com/nyreg/Document/Ie10866ba485e11e894efd0494cf15b64?contextData=%28sc.Default%29&originationContext=documenttoc&transitionType=CategoryPageItem&viewType=FullText"
   },
   {
    "ids": [
     "plan",
     "annual",
     "intent",
     "hours_1",
     "hours_2",
     "hours_3",
     "hours_4",
     "hours_5",
     "hours_6",
     "hours_7",
     "hours_8",
     "hours_9",
     "hours_10",
     "hours_11",
     "hours_12",
     "response",
     "revision",
     "materials",
     "quarterly"
    ],
    "url": "https://govt.westlaw.com/nycrr/Document/I3652de29c22211ddb29d8bee567fca9f?bhcp=1&contextData=%28sc.Default%29&originationContext=documenttoc&transitionType=CategoryPageItem&viewType=FullText"
   }
  ]
 },
 {
  "region": "US-OH",
  "rule": "annual",
  "status": "D",
  "citation": "Ohio Rev. Code §3321.042(C) • HB33",
  "review": "Use the five-calendar-day window for commencement, district move or withdrawal and 30 August for subsequent years. Do not apply the former process to a new notice.",
  "date": "2023-10-03",
  "sources": [
   "https://codes.ohio.gov/ohio-revised-code/section-3321.042"
  ],
  "manual": [
   {
    "ids": [
     "ack",
     "move",
     "start",
     "annual",
     "withdraw"
    ],
    "url": null
   }
  ]
 },
 {
  "region": "US-OK",
  "rule": "subjects",
  "status": "G",
  "citation": "Oklahoma State Department of Education • home instruction",
  "review": "Check good faith and educational equivalence. Guidance does not create a teacher-certification precondition.",
  "date": null,
  "sources": [
   "https://oklahoma.gov/education/services/school-choice/home-school.html"
  ],
  "manual": []
 },
 {
  "region": "US-OR",
  "rule": "test_3",
  "status": "G",
  "citation": "ODE testing timetable • ORS 339.035",
  "review": "Review the 15 August testing schedule for grades 3, 5, 8 and 10. Check first-test timing after withdrawal, annual sports testing and IEP or PDP alternatives.",
  "date": null,
  "sources": [
   "https://www.oregon.gov/ode/learning-options/homeschool/pages/infoabouttesting.aspx"
  ],
  "manual": []
 },
 {
  "region": "US-PA",
  "rule": "filing",
  "status": "G",
  "citation": "Pennsylvania Department of Education • §1327.1(b)",
  "review": "Distinguish filing before commencement from the annual 1 August deadline. Check the affidavit or unsworn declaration route.",
  "date": null,
  "sources": [
   "https://www.pa.gov/agencies/education/resources/policies-acts-and-laws/basic-education-circulars-becs/purdons-statutes/home-education-program"
  ],
  "manual": []
 },
 {
  "region": "US-RI",
  "rule": "progress",
  "status": "G",
  "citation": "RIDE home instruction FAQ",
  "review": "Confirm school committee approval and the agreed progress method. Avoid imposing a uniform test date from the FAQ.",
  "date": null,
  "sources": [
   "https://ride.ri.gov/sites/g/files/xkgbur806/files/Portals/0/Uploads/Documents/Students-and-Families-Great-Schools/Educational-Programming/HomeSchooling/FAQ-Home-Instruction.pdf#page=1"
  ],
  "manual": [
   {
    "ids": [
     "tests",
     "appeal",
     "reports"
    ],
    "url": "https://ride.ri.gov/students-families/education-programs/home-schooling?language=en"
   },
   {
    "ids": [
     "progress"
    ],
    "url": null
   },
   {
    "ids": [
     "approval",
     "register",
     "subjects",
     "attendance"
    ],
    "url": null
   }
  ]
 },
 {
  "region": "US-SC",
  "rule": "association",
  "status": "T",
  "citation": "S.C. Code §59-65-47 • 1992 Act 313 §1",
  "review": "Check a qualifying association with at least 50 members and continuing compliance. Do not combine the alternative approval routes.",
  "date": null,
  "sources": [
   "https://www.scstatehouse.gov/query?conid=76269379&key=59-65&op=codeoflawssearch&perpage=10&searchtext=59+65+10&start=0"
  ],
  "manual": []
 },
 {
  "region": "US-SD",
  "rule": "transition",
  "status": "D",
  "citation": "2021 ch 76 §6, SB177 • SDCL 13-27-7",
  "review": "The revised law uses an initial notice and 30-day event notices on district move or public or nonpublic school enrolment. No annual refiling solely for continuation. Confirm the recipient and transition date.",
  "date": "2021-07-01",
  "sources": [
   "https://sdlegislature.gov/api/Statutes/13-27-7.html",
   "https://mylrc.sdlegislature.gov/api/Documents/SessionLaw/219003.pdf?Year=2021#page=1",
   "https://doe.sd.gov/oatq/documents/SchoolDistrictRole.pdf#page=2"
  ],
  "manual": []
 },
 {
  "region": "US-TN",
  "rule": "test_5",
  "status": "G",
  "citation": "Tennessee Department of Education • §49-6-3050(b)(5)",
  "review": "Grades 5, 7 and 9 apply to the independent route. Verify test options and any change of school category.",
  "date": null,
  "sources": [
   "https://comptroller.aem.extglb.tn.gov/content/dam/tn/education/nonpublic/Home_School_FAQ.pdf#page=5"
  ],
  "manual": [
   {
    "ids": [
     "test_5",
     "test_7",
     "test_9"
    ],
    "url": "https://comptroller.aem.extglb.tn.gov/content/dam/tn/education/nonpublic/Home_School_FAQ.pdf#page=5"
   },
   {
    "ids": [
     "umbrella",
     "duplicate"
    ],
    "url": null
   },
   {
    "ids": [
     "term",
     "intent",
     "attendance"
    ],
    "url": null
   }
  ]
 },
 {
  "region": "US-TX",
  "rule": "annual",
  "status": "G",
  "citation": "Texas Education Agency • assurance letters",
  "review": "A district may request assurance in an individual case. Do not renew that request automatically each year.",
  "date": null,
  "sources": [
   "https://tea2.tea.texas.gov/administrator-addressed-taa/taa-letters/home-schools"
  ],
  "manual": []
 },
 {
  "region": "US-UT",
  "rule": "receipt",
  "status": "G",
  "citation": "Utah State Board of Education • §53G-6-204",
  "review": "The 30-day receipt period starts on receipt of notification and belongs to the district. It is not a family approval waiting period.",
  "date": null,
  "sources": [
   "https://schools.utah.gov/parent/homeschool"
  ],
  "manual": []
 },
 {
  "region": "US-VA",
  "rule": "notice",
  "status": "T",
  "citation": "Va. Code §22.1-254.1(B)",
  "review": "Read both sentences of subsection B. Annual notice is due by 15 August. A move or midyear start requires prompt notice and compliance within 30 days of that notice.",
  "date": null,
  "sources": [
   "https://law.lis.virginia.gov/vacode/title22.1/chapter14/section22.1-254.1/?preview=true&site_id=1864"
  ],
  "manual": []
 },
 {
  "region": "US-VT",
  "rule": "initial",
  "status": "T",
  "citation": "16 V.S.A. §166b(a)",
  "review": "Count at least ten business days before commencement. Confirm the applicable year and required contents before calculating timeliness.",
  "date": null,
  "sources": [
   "https://legislature.vermont.gov/statutes/section/16/003/00166b"
  ],
  "manual": [
   {
    "ids": [
     "assessment_1",
     "assessment_2"
    ],
    "url": "https://legislature.vermont.gov/statutes/section/16/003/00166b"
   }
  ]
 },
 {
  "region": "US-WA",
  "rule": "intent",
  "status": "T",
  "citation": "RCW 28A.200.010(1)(a)",
  "review": "Check 15 September or the alternative within two weeks of the start of a public school quarter, trimester or semester.",
  "date": null,
  "sources": [
   "https://app.leg.wa.gov/rcw/default.aspx?cite=28A.200.010"
  ],
  "manual": []
 },
 {
  "region": "US-WI",
  "rule": "term",
  "status": "V",
  "citation": "Wis. Stat. §118.165(1)(c)–(d) • DPI reproduction",
  "review": "Distinguish the 875-hour requirement from curriculum and its religious qualification. The reproduction alone cannot prove the current amendment history. Check PI-1206 independently.",
  "date": null,
  "sources": [
   "https://dpi.wi.gov/sites/default/files/imce/parental-education-options/pdf/home%20based%20statutes.pdf#page=2"
  ],
  "manual": [
   {
    "ids": [
     "late",
     "annual"
    ],
    "url": "https://dpi.wi.gov/sites/default/files/imce/parental-education-options/pdf/home-faq-2020-12-final.pdf#page=3"
   },
   {
    "ids": [
     "move"
    ],
    "url": null
   },
   {
    "ids": [
     "term"
    ],
    "url": "https://dpi.wi.gov/sites/default/files/imce/parental-education-options/pdf/home%20based%20statutes.pdf#page=2"
   }
  ]
 },
 {
  "region": "US-WV",
  "rule": "annual",
  "status": "T",
  "citation": "W. Va. Code §18-8-1(c)(2)(C)–(D)",
  "review": "Separate annual assessment from selected-year submission. Keep copies for three years and assess remediation only on the relevant outcome.",
  "date": null,
  "sources": [
   "https://code.wvlegislature.gov/pdf/18-8-1/#page=3"
  ],
  "manual": []
 },
 {
  "region": "US-WY",
  "rule": "submission",
  "status": "D",
  "citation": "HB0046 • 2025 Homeschool Freedom Act",
  "review": "Annual curriculum submission to the local board was removed. Do not recreate it on renewal. Review instructional duties under the remaining text.",
  "date": "2025-07-01",
  "sources": [
   "https://wyoleg.gov/Legislation/2025/HB0046"
  ],
  "manual": []
 }
]$matrix$::jsonb)
$$;
revoke all on function authority_enrolment_private.currency_review() from public,anon,authenticated,service_role;

create or replace function authority_enrolment_private.regulatory_register(org uuid) returns jsonb
language sql stable set search_path='' as $$
 with currency as materialized (select item from authority_enrolment_private.currency_review() item), library as materialized (
  select b,b->>'jurisdiction' region from jsonb_array_elements(authority_enrolment_private.coverage(org)) b
 ), packs as materialized (
  select l.*,q.focus,
    (select jsonb_build_object('asOf','2026-12-21','currency',cur.item,'rule',ev.id,'label',r->>'label','finding',case when d.finding='Gap' then 'Verify' else d.finding end,
     'source',d.source_id,'locator',coalesce(v.finding->>'cite',ev.cite),'analysis',coalesce(v.finding->>'summary',ev.note),'supplement',d.supplement,'evidence',to_jsonb(ev)||jsonb_build_object(
       'provisions',v.entries,'recheck',v.finding,'locators',ev.locators||
       coalesce((select jsonb_object_agg(key,value->>'cite') from jsonb_each(v.entries)),'{}'::jsonb)),
     'windows',(select count(*) from jsonb_array_elements(p.rules) e where e ? 'window'),
     'applicable',(select count(*) from jsonb_array_elements(p.rules) e where e->>'mode' in ('required','prohibited')))
     from authority_enrolment_private.statutory_checks() d
     join authority_enrolment_private.legislative_points() ev on ev.region=d.region and ev.id=case when d.region='US-NC' then 'closure' else d.rule_id end and ev.prior=d.finding
     join authority_enrolment_private.provision_review() v on v.region=ev.region
     join currency cur on cur.item->>'region'=ev.region and cur.item->>'rule'=ev.id
     join authority_enrolment_private.framework_sources f on f.jurisdiction=d.region and f.source_id=d.source_id
     cross join lateral jsonb_array_elements(p.rules) r
     where d.region=l.region and f.revision=p.revision and r->>'id'=ev.id) checkpoint,p.revision,p.rules,p.zone,p.valid_from,p.valid_until,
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
 ), checks as materialized (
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
 ],null) base_holds,
 encode(sha256(convert_to(jsonb_build_array(p.region,p.revision,p.rules,p.focus,p.checkpoint,p.config,
 p.b->'edition',p.b->'seq',p.b->'confidence',s.versions,
 (select max(seq) from authority_enrolment_private.change_events where authority_id=org and profile=p.region),
 case when p.region='US-CT' then array[p.day_at>=date '2027-07-01',p.day_at>=date '2028-07-01'] end)::text,'UTF8')),'hex') basis
 from packs p left join summary s using(region) left join stats t using(region)
 ), files as materialized (
 select c.*,v.documents,v.contributed,v.earliest,
 encode(sha256(convert_to(jsonb_build_array('4.8P.8',c.basis,v.versions)::text,'UTF8')),'hex') stamp,
 case when v.ready=c.total-1 and v.ready>0 then array_remove(c.base_holds,'Verify applicable text and scope')
 else c.base_holds||array['Complete source, commencement and exception checks'] end holds,
 v.ready
 from checks c cross join lateral (
  select jsonb_object_agg(i.id,jsonb_build_object('label',i.rule->>'label','mode',i.rule->>'mode',
   'basis',i.rule->>'basis','policy',i.policy,'ready',coalesce(i.ok,false),'entry',i.entry,'recorded',i.recorded,
   'current',coalesce(i.linked,false),'mine',i.actor=auth.uid())) documents,
   count(*) filter(where i.ok) ready,min(i.recorded) earliest,
   bool_or(i.actor=auth.uid()) contributed,
   jsonb_agg(jsonb_build_array(i.id,i.event,coalesce(i.ok,false)) order by i.id) versions
  from (
   select r rule,r->>'id' id,t.entry,t.actor,t.recorded,t.event,t.basis=c.basis linked,
    (r->>'mode'='local' or coalesce(c.checkpoint#>>array['evidence','provisions',r->>'id','kind']='Product or local choice',false)) policy,
    t.basis=c.basis and t.recorded>now()-case when c.failures>0 then interval '30 days' else interval '90 days' end
    and (t.entry->>'kind'='policy' or ((t.entry->>'starts')::date<=c.day_at and
      ((t.entry->>'ends') is null or (t.entry->>'ends')::date>=c.day_at))) ok
   from jsonb_array_elements(c.rules) r left join lateral (
    select * from authority_enrolment_private.provision_attestations e where e.authority_id=org and e.region=c.region
    and e.rule_id=r->>'id' order by event desc limit 1
   ) t on true where r->>'mode'<>'safeguard'
  ) i
 ) v
 ), audited as (
 select c.*,a.seq,a.decision,a.note,a.recorded,a.reviewer,
 coalesce(a.stamp=c.stamp and coalesce((a.evidence->>'first_at')::timestamptz,a.recorded)>now()-case when c.failures>0 then interval '30 days' else interval '90 days' end,false) fresh,
 case when a.decision='confirm' then a.evidence->'prior' end prior
 from files c left join lateral (select * from authority_enrolment_private.regulatory_reviews
 where authority_id=org and region=c.region order by seq desc limit 1) a on true
 )
 select coalesce(jsonb_agg(b||jsonb_build_object('audit',jsonb_build_object(
 'milestones',case when region='US-CT' then jsonb_build_array(
  jsonb_build_object('date','2027-07-01','label','PA 26-37 §1 · Public school withdrawal','active',day_at>=date '2027-07-01'),
  jsonb_build_object('date','2028-07-01','label','PA 26-37 §1 · Covered annual intent forms','active',day_at>=date '2028-07-01'))
  when b->>'commencement' is not null then jsonb_build_array(jsonb_build_object('date',b->>'commencement',
   'label','Research edition transition','active',day_at>=(b->>'commencement')::date)) else '[]'::jsonb end,
 'checkpoint',checkpoint,'dossier',documents,'basis',basis,'ready',ready,'contributed',coalesce(contributed,false),
 'signed',coalesce(fresh and decision='confirm' and cardinality(holds)=0,false),
 'firstSigned',case when decision='confirm' then (select prev.recorded from authority_enrolment_private.regulatory_reviews prev where prev.authority_id=org and prev.region=audited.region and prev.seq=audited.seq-1) end,'enforceable',false,'focus',focus,'revision',revision,'refs',coalesce(refs,'[]'),'failures',coalesce(failures,0),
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
  if jsonb_typeof(e) is distinct from 'object' or octet_length(e::text)>9000 or
   e-array['id','kind','url','citation','edition','starts','ends','dateProof','exceptions','read','amendment','historyUrl']<>'{}' or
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
   if (a#>>array['dossier',k,'policy']) is distinct from 'true' or e ?| array['starts','ends','url','amendment','historyUrl'] then raise insufficient_privilege;end if;
  else
   if jsonb_typeof(e->'amendment') is distinct from 'string' or
     length(btrim(regexp_replace(e->>'amendment','[[:space:]]+',' ','g'))) not between 24 and 800 or
     length(e->>'amendment')>800 or
     jsonb_typeof(e->'historyUrl') is distinct from 'string' or length(e->>'historyUrl')>1200 or
     e->>'historyUrl' !~ '^https://[a-zA-Z0-9.-]+[.][a-zA-Z]{2,}/[^[:space:]]*$' or
     lower(e->>'historyUrl') ~ '^https://([a-z0-9.-]+[.])?justia[.]com/'
   then raise invalid_parameter_value;end if;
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
  'currency',a#>'{checkpoint,currency}','finding',a#>'{checkpoint,evidence,recheck}','dossier',a->'dossier','refs',a->'refs','first_at',case when d='confirm' then a->'recorded' end,'revision',a->'revision','milestones',a->'milestones','holds',a->'holds','prior',case when d='confirm' then a->'note' end),a->>'stamp');
end $function$
;
