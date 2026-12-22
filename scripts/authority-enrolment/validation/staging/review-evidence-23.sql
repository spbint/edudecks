begin;
-- Research only. Do not touch review decisions, legal dates, rule bindings or release predicates.
do $guard$
begin
 if strpos(pg_get_functiondef('authority_enrolment_private.dispatch_watch()'::regprocedure),'owvxggviughmpursepof.supabase.co')=0
 or to_regprocedure('authority_enrolment_private.currency_review_p22()') is not null then raise exception 'Unexpected staging baseline';end if;
end $guard$;
alter function authority_enrolment_private.currency_review() rename to currency_review_p22;
create function authority_enrolment_private.currency_review() returns setof jsonb language sql immutable set search_path='' rows 63 as $$
 with updates as (select key j,value p from jsonb_each($notes${
  "US-CT": {
    "links": [
      "https://prdext2.cga.ct.gov/2026/ACT/PA/PDF/2026PA-00037-R00HB-05468-PA.PDF",
      "https://prdext3.cga.ct.gov/2026/ACT/PA/PDF/2026PA-00037-R00HB-05468-PA.PDF"
    ],
    "text": "Both legislature copies of Act 26-37 matched the monitored PDF (SHA-256 prefix 14e78ca905a9). Section 1 distinguishes the 1 July 2027 withdrawal provisions from annual intent beginning with the 2028 school year. Check 1 October, moves within fourteen days, age and deemed compliance separately. No early deadline.",
    "question": "Compare §1(c)–(e) and §2 against the failed publication. Check the 2027 and 2028 phases before nominating US-CT-PA26-37-P22. A separate registrar must confirm."
  },
  "US-WI": {
    "links": [
      "https://docs.legis.wisconsin.gov/statutes/statutes/118.pdf",
      "https://docs.legis.wisconsin.gov/statutes/statutes/115.pdf",
      "https://dpi.wi.gov/media/27643/download?inline",
      "https://docs.legis.wisconsin.gov/statutes/prefaces/certificate",
      "https://docs.legis.wisconsin.gov/1983/related/acts/512.pdf",
      "https://docs.legis.wisconsin.gov/2025/related/acts"
    ],
    "text": "The certified 4 December 2026 chapter and Act 512 match on §118.165(1)(c)–(d) after normalising punctuation and case. Keep 875 hours separate from the curriculum and religious qualification. Chapter 115 §115.30(3) and the current DPI FAQ agree on 15 October. The late withdrawal instruction is agency guidance. The FAQ is not the sample form.",
    "question": "Check the Act 512 scan, commencement and later orders before accepting the certified edition. The chapter HTML returned a future publication date. Compare US-WI-DPI-FAQ-P22 only with the old FAQ.",
    "cite": "Wis. Stat. §§118.165(1)(c)–(d), 115.30(3) • certified PDF editions and DPI FAQ"
  },
  "US-AL": {
    "links": [
      "https://archive.org/details/alabamaschoolcod0000vari",
      "https://archive.org/details/alabama-acts-1926_1927",
      "https://www.alabamaachieves.org/wp-content/uploads/2021/01/Packet-for-Disposing-of-School-Property.pdf#page=9"
    ],
    "text": "The digitised 1927 School Code contains the Governor’s proclamation (p 21) and §303 (pp 108–109). The proclaimed 1 October 1927 date applies to that code. The tutor certificate, hours, 140 days, advance filing and records appear in the historical section. Do not apply the historical date to the current wording.",
    "question": "Compare the page images and Code of Alabama 1940, volume 8, Title 52 §300, with §16-28-5. Record intervening amendments or continuity before assigning an operative date."
  },
  "US-NY": {
    "links": [
      "https://dos.ny.gov/system/files/documents/2026/01/010726.pdf",
      "https://dos.ny.gov/system/files/documents/2026/06/060326.pdf",
      "https://dos.ny.gov/system/files/documents/2026/09/093026.pdf",
      "https://www.regents.nysed.gov/sites/regents/files/1226brca2.pdf"
    ],
    "text": "Screening the 2026 State Register through issue 50 found agenda language and cross-references. It did not establish an adopted assessment amendment. Keep the 2027 agenda separate from current requirements. Check the later of four weeks from materials receipt or 15 August and exclude expired relief.",
    "question": "Verify the current official Title 8 supplement, emergency filings and adoption history under §100.10(c) and (h). Test August receipt and alternate-year narrative assessment before signing."
  }
}$notes$::jsonb))
 select case when p is null then x else x||jsonb_build_object(
 'review','4.8P.23 · Technical evidence only. '||(p->>'text'),
 'reviewQuestion',p->>'question','citation',coalesce(p->>'cite',x->>'citation'),
 'sources',(select jsonb_agg(link order by seq) from
 (select link,min(i) seq from jsonb_array_elements_text((p->'links')||(x->'sources')) with ordinality t(link,i) group by link) links),
 'checks',(select coalesce(jsonb_agg(case
 when j='US-WI' and entry->'ids' ? 'term' then entry||jsonb_build_object('cite','Wis. Stat. §118.165(1)(c)–(d) • 4 December chapter','note',p->>'text','links',p->'links')
 when j='US-WI' and entry->'ids' ? 'annual' then entry||jsonb_build_object('cite','Wis. Stat. §115.30(3) and DPI FAQ','links',p->'links','note','Review 15 October and distinguish the guidance for later withdrawal. Check district updates independently.')
 when j='US-AL' and entry->'ids' ? 'tutor' then entry||jsonb_build_object('note',p->>'text','links',(p->'links')||(entry->'links'))
 else entry end order by pos),'[]'::jsonb) from jsonb_array_elements(x->'checks') with ordinality c(entry,pos))
 ) end
 from authority_enrolment_private.currency_review_p22() x left join updates on j=x->>'region'
$$;
revoke all on function authority_enrolment_private.currency_review() from public,anon,authenticated,service_role;
do $verify$
begin
 if (select count(*) from authority_enrolment_private.currency_review())<>63
 or (select count(*) from authority_enrolment_private.currency_review() x where x->>'review' like '4.8P.23%')<>4
 or exists(select x-ARRAY['review','reviewQuestion','citation','sources','checks'] from authority_enrolment_private.currency_review() x
 except select x-ARRAY['review','reviewQuestion','citation','sources','checks'] from authority_enrolment_private.currency_review_p22() x)
 or exists(select from authority_enrolment_private.staff s cross join lateral jsonb_array_elements(authority_enrolment_private.regulatory_register(s.authority_id)) t where active and is_registrar and (t#>>'{release,state}' is distinct from 'Quarantined' or t#>>'{release,canStage}' is distinct from 'false')) then raise exception 'Evidence or quarantine invariant failed';end if;
end $verify$;
commit;
