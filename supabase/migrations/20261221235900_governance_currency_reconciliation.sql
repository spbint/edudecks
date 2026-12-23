-- 4.8P.8 follow-up. Preserve the original research and preview rows for audit.
alter function authority_enrolment_private.currency_review() rename to currency_review_initial;
create function authority_enrolment_private.currency_review() returns setof jsonb
language sql immutable set search_path='' rows 63 as $$
 with changes as (select value as item from jsonb_array_elements($changes$[
 {
  "region": "AU-NSW",
  "rule": "lead",
  "status": "G",
  "citation": "NSW home schooling requirements • administrative transfer",
  "review": "Responsibility moved from NESA to the Department of Education on 5 May 2025. The recommended 12 weeks is planning guidance. Do not convert it to a filing deadline or authorisation to start.",
  "date": null,
  "sources": [
   "https://www.nsw.gov.au/education-and-training/home-schooling/requirements-home-schooling",
   "https://www.nsw.gov.au/ministerial-releases/department-of-education-to-take-on-oversight-of-home-schooling-nsw",
   "https://www.nsw.gov.au/education-and-training/home-schooling/requirements-home-schooling/fact-sheets/how-to-apply"
  ],
  "manual": []
 },
 {
  "region": "AU-WA",
  "rule": "moderation",
  "status": "D",
  "citation": "School Education Act 1999 s 51 • WA Gazette 29 December 2000 p 7904",
  "review": "The proclamation excluded ss 182(3) and 208, not the home education provisions. Check the moderator’s first evaluation within three months and the later review cycle separately.",
  "date": "2001-01-01",
  "sources": [
   "https://www.legislation.wa.gov.au/legislation/prod/filestore.nsf/FileURL/mrdoc_35969.pdf/%24FILE/Proclamation%20School%20Education%20Act%201999%20-%20%5B00-00-00%5D.pdf?OpenElement=#page=1",
   "https://www.legislation.wa.gov.au/legislation/prod/filestore.nsf/FileURL/mrdoc_49345.pdf/%24FILE/School%20Education%20Act%201999%20-%20%5B04-l0-00%5D.pdf?OpenElement=#page=74",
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
  "region": "GB-SCT",
  "rule": "consent",
  "status": "T",
  "citation": "Education (Scotland) Act 1980 ss 35 and 137",
  "review": "Section 35 turns on prior public school attendance. Check consent and reasonable excuse. The general one-month commencement provision has exceptions including Schedule 6. Confirm applicability before assigning a date.",
  "date": null,
  "sources": [
   "https://www.legislation.gov.uk/ukpga/1980/44/section/35",
   "https://www.legislation.gov.uk/ukpga/1980/44/part/VII/crossheading/general/made",
   "https://www.gov.scot/binaries/content/documents/govscot/publications/advice-and-guidance/2025/01/home-education-guidance-2/documents/home-education-guidance/home-education-guidance/govscot%3Adocument/home-education-guidance.pdf#page=18"
  ],
  "manual": []
 },
 {
  "region": "GB-WLS",
  "rule": "consent",
  "status": "D",
  "citation": "Education (Pupil Registration) (Wales) Regulations 2010, SI 2010/1954 r 8(2)",
  "review": "The instrument began in September 2010. For a local authority special-school placement check exclusions under r 8(1)(a), (j), (m) or r 9, and council consent or a Welsh Ministers direction following refusal. Separate English commencement orders.",
  "date": "2010-09-01",
  "sources": [
   "https://www.legislation.gov.uk/wsi/2010/1954/pdfs/wsi_20101954_mi.pdf#page=3",
   "https://www.legislation.gov.uk/wsi/2010/1954/pdfs/wsi_20101954_mi.pdf#page=9",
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
  "region": "US-AR",
  "rule": "late",
  "status": "T",
  "citation": "6 CAR §§33-103–104 • 2021 Act 623 and 2025 HB1490",
  "review": "Act 623 replaced fourteen calendar days with five school days. Approval on 8 April 2021 alone does not establish commencement. HB1490 died in committee on 5 May 2025. Retain property, discipline and waiver checks. A district move uses 30 calendar days from residency.",
  "date": null,
  "sources": [
   "https://webftp.blr.arkansas.gov/Home/FTPDocument?path=ACTS%2F2021R%2FPublic%2FACT623.pdf#page=1",
   "https://codeofarrules.arkansas.gov/Rules/Rule?chapterID=47&levelType=section&partID=237&sectionID=23640&subChapterID=58&subPartID=3853&titleID=6",
   "https://codeofarrules.arkansas.gov/Rules/Rule?chapterID=47&levelType=section&partID=237&sectionID=23641&subChapterID=58&subPartID=3853&titleID=6",
   "https://arkleg.state.ar.us/Bills/Detail?ddBienniumSession=2025%2F2025R&id=HB1490"
  ],
  "manual": []
 },
 {
  "region": "US-DC",
  "rule": "stop",
  "status": "T",
  "citation": "5-E DCMR 5203.2 • OSSE final rule process",
  "review": "Board approval on 16 July 2008 was a procedural step. Verify final publication separately. Written discontinuation notice is due 15 days beforehand excluding weekends and District holidays.",
  "date": null,
  "sources": [
   "https://osse.dc.gov/publication/dc-homeschool-regulation",
   "https://osse.dc.gov/sites/default/files/dc/sites/osse/publication/attachments/DCMR%205200%20Homeschooling.pdf#page=3"
  ],
  "manual": []
 },
 {
  "region": "US-DE",
  "rule": "enrolment",
  "status": "T",
  "citation": "14 Del. C. §2704(a)–(b) • 84 Del. Laws ch 81 §376",
  "review": "Use 30 September for enrolment. The department’s 2026 schedule confirms that the older 5 October date was superseded. Preserve 31 July for attendance. The amending Act was approved 30 June 2023. Confirm historical commencement separately.",
  "date": null,
  "sources": [
   "https://delcode.delaware.gov/title14/c027/sc01/index.html",
   "https://education.delaware.gov/?page_id=5613",
   "https://legis.delaware.gov/SessionLaws/Chapter?id=41700"
  ],
  "manual": [
   {
    "ids": [
     "enrolment",
     "attendance"
    ],
    "url": "https://education.delaware.gov/?page_id=5613"
   },
   {
    "ids": [
     "opening"
    ],
    "url": "https://education.delaware.gov/?page_id=5613"
   }
  ]
 },
 {
  "region": "US-FL",
  "rule": "portfolio",
  "status": "D",
  "citation": "Fla. Stat. §1002.41(1)(d)–(e) • ch 2018-134",
  "review": "The date identifies HB731’s portfolio amendment. The 2026 statute preserves the two-year retention period and inspection on 15 days’ written notice. Inspection is conditional, not an annual upload.",
  "date": "2018-07-01",
  "sources": [
   "https://www.flsenate.gov/Laws/Statutes/2026/1002.41",
   "https://flsenate.gov/Session/Bill/2018/731/ByVersion",
   "https://www.flsenate.gov/Session/Bill/2018/731/BillText/e2/PDF#page=4"
  ],
  "manual": []
 },
 {
  "region": "US-MI",
  "rule": "report",
  "status": "D",
  "citation": "MCL 380.1561 • 1996 PA 339 and MDE guidance",
  "review": "Section history dates the home education amendment to July 1996 and shows later amendments in 2010 and 2017. MDE confirms (f) alone does not trigger nonpublic membership reporting. Separately check a combined election or service request.",
  "date": "1996-07-01",
  "sources": [
   "https://www.legislature.mi.gov/Laws/MCL?objectName=MCL-380-1561",
   "https://www.legislature.mi.gov/documents/1995-1996/billanalysis/House/pdf/1995-HLA-5803-B.pdf#page=1",
   "https://www.michigan.gov/mde/services/flexible-learning/options/nonpub-home/home-school-information/exemption-f-home-school",
   "https://legislature.mi.gov/Laws/MCL?objectName=mcl-380-1561"
  ],
  "manual": []
 },
 {
  "region": "US-SC",
  "rule": "association",
  "status": "D",
  "citation": "S.C. Code §59-65-47 • 1996 Act 429 §§4–5",
  "review": "Act 429 became law without signature on 20 June 1996. The 50-member route is distinct from §59-65-45 under 1992 Act 313. Confirm bona fide membership and continuing compliance with association standards.",
  "date": "1996-06-20",
  "sources": [
   "https://www.scstatehouse.gov/code/t59c065",
   "https://www.scstatehouse.gov/sess111_1995-1996/bills/4431"
  ],
  "manual": []
 },
 {
  "region": "US-UT",
  "rule": "receipt",
  "status": "D",
  "citation": "Utah Code §53G-6-204(3)–(5) • HB209",
  "review": "Check prior notification first. A board cannot require repeat notice if the parent already notified it on or before 7 May 2025, including by affidavit. The board acknowledges a new notice within 30 days. Keep withdrawal procedures separate.",
  "date": "2025-05-07",
  "sources": [
   "https://le.utah.gov/xcode/Title53G/Chapter6/C53G-6-S204_2025050720250507.pdf#page=2",
   "https://le.utah.gov/Session/2025/bills/enrolled/HB0209.pdf",
   "https://schools.utah.gov/parent/homeschool"
  ],
  "manual": []
 },
 {
  "region": "US-VT",
  "rule": "initial",
  "status": "D",
  "citation": "16 V.S.A. §166b(a) • 2023 Act 66 §5",
  "review": "Act 66 changed the prior hearing process. Use the current notice requirement at least ten business days before starting and verify required contents. The date shown relates to the amending Act.",
  "date": "2023-06-14",
  "sources": [
   "https://legislature.vermont.gov/statutes/section/16/003/00166b",
   "https://legislature.vermont.gov/Documents/2024/Docs/ACTS/ACT066/ACT066%20Act%20Summary.pdf#page=1"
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
 }
]$changes$::jsonb))
 select coalesce(c.item,p) from authority_enrolment_private.currency_review_initial() p
 left join changes c on c.item->>'region'=p->>'region'
$$;
revoke all on function authority_enrolment_private.currency_review() from public,anon,authenticated,service_role;

alter view authority_enrolment_private.preview_packs rename to preview_packs_before_currency;
create view authority_enrolment_private.preview_packs with(security_invoker=true) as
select p.profile,p.revision,p.jurisdiction,p.pathway,p.zone,p.valid_from,p.valid_until,p.source,p.source_url,
case when p.revision=1 and p.profile in ('US-DE','GB-WLS','US-UT') then
 (select jsonb_agg(r||case p.profile||'/'||(r->>'id')
 when 'US-DE/enrolment' then jsonb_build_object('label','Report enrolment by 30 September',
    'basis','14 Del. C. §2704(b) requires the annual enrolment statement by 30 September. The separate attendance return is due by 31 July.',
    'window',jsonb_set(r->'window','{calculation}','"09-30"'))
 when 'US-UT/notice' then jsonb_build_object('label','Check prior notification before sending a first notice',
    'basis','Under §53G-6-204(4) the board may not require another notice if the parent already notified that board on or before 7 May 2025, including by affidavit. Use this step only for a genuine first notice. Confirm any district change.')
 when 'US-UT/receipt' then jsonb_build_object('basis','The board acknowledges a new notice within 30 days of receipt. Do not start a fresh clock solely because a previous affidavit remains on file.')
 when 'GB-WLS/consent' then jsonb_build_object('label','Check the special school roll removal conditions',
    'basis','For a council-arranged placement check regulation 8(2), including paragraph (1)(a), (j), (m) and regulation 9 exceptions. Otherwise check council consent or a Welsh Ministers direction following refusal.')
 when 'GB-WLS/notice' then jsonb_build_object('basis','Give written notice. Check attendance orders and special-school placement exceptions separately under regulation 8.')
 else '{}'::jsonb end order by pos) from jsonb_array_elements(p.rules) with ordinality t(r,pos))
else p.rules end rules from authority_enrolment_private.preview_packs_before_currency p;
revoke all on authority_enrolment_private.preview_packs from public,anon,authenticated,service_role;

alter function authority_enrolment_private.legislative_points() rename to legislative_points_before_currency;
create function authority_enrolment_private.legislative_points()
returns table(region text,id text,prior text,cite text,note text,extra jsonb,url text,type text,effective date,locators jsonb,routes jsonb)
language sql immutable set search_path='' as $$
 select p.region,p.id,p.prior,
 case when p.region='US-DE' then '14 Del. C. §2704(a)–(b)' else p.cite end,
 case when p.region='US-DE' then 'Submit enrolment by 30 September and attendance by 31 July. Use the updated state schedule.' else p.note end,
 case when p.region='US-DE' then '[{"title":"Delaware Code §2704","url":"https://delcode.delaware.gov/title14/c027/sc01/index.html#2704"},{"title":"DDOE updated filing period","url":"https://education.delaware.gov/?page_id=5613"}]'::jsonb else p.extra end,
 case when p.region='US-DE' then 'https://delcode.delaware.gov/title14/c027/sc01/index.html#2704' else p.url end,
 p.type,p.effective,case when p.region='US-DE' then p.locators||'{"enrolment":"14 Del. C. §2704(b) • 30 September","attendance":"14 Del. C. §2704(a) • 31 July"}'::jsonb else p.locators end,p.routes
 from authority_enrolment_private.legislative_points_before_currency() p
$$;
revoke all on function authority_enrolment_private.legislative_points() from public,anon,authenticated,service_role;

-- Add the annual calculation to both existing fixed-date lists. Preserve other dates for other profiles.
do $$
declare signature regprocedure; original text;
begin
 foreach signature in array array[
  'authority_enrolment_private.validate_pack()'::regprocedure,
  'authority_enrolment_private.evaluate_pack(text,integer,date,jsonb)'::regprocedure
 ] loop
  original:=pg_get_functiondef(signature);
  if strpos(original,'''09-01'',''10-01'',''10-05''')=0 then raise exception 'Fixed-date list changed in %',signature;end if;
  execute replace(original,'''09-01'',''10-01'',''10-05''','''09-01'',''09-30'',''10-01'',''10-05''');
 end loop;
end $$;
