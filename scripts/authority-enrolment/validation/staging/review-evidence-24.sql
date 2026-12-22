begin;
-- Research only. Do not touch review decisions, legal dates, rule bindings or release predicates.
do $guard$
begin
 if strpos(pg_get_functiondef('authority_enrolment_private.dispatch_watch()'::regprocedure),'owvxggviughmpursepof.supabase.co')=0
 or to_regprocedure('authority_enrolment_private.currency_review_p23()') is not null then raise exception 'Unexpected staging baseline';end if;
end $guard$;
alter function authority_enrolment_private.currency_review() rename to currency_review_p23;
create function authority_enrolment_private.currency_review() returns setof jsonb language sql immutable set search_path='' rows 63 as $$
 with updates as (select key j,value p from jsonb_each($notes${
  "US-WI": {
    "links": [
      "https://docs.legis.wisconsin.gov/statutes/statutes/118.pdf",
      "https://docs.legis.wisconsin.gov/statutes/statutes/115.pdf",
      "https://dpi.wi.gov/media/27643/download?inline",
      "https://docs.legis.wisconsin.gov/statutes/prefaces/certificate",
      "https://docs.legis.wisconsin.gov/1983/related/acts/512.pdf",
      "https://docs.legis.wisconsin.gov/2025/related/acts",
      "https://docs.legis.wisconsin.gov/1989/related/acts/336.pdf",
      "https://docs.legis.wisconsin.gov/1995/related/acts/27.pdf",
      "https://docs.legis.wisconsin.gov/1997/related/acts/27.pdf",
      "https://docs.legis.wisconsin.gov/2009/related/acts/41.pdf",
      "https://docs.legis.wisconsin.gov/statutes/statutes/991.pdf",
      "https://docs.legis.wisconsin.gov/1983/statutes/statutes/991.pdf#page=2",
      "https://docs.legis.wisconsin.gov/1983/statutes/statutes/118.pdf",
      "https://docs.legis.wisconsin.gov/1983/related/acts/36.pdf",
      "https://docs.legis.wisconsin.gov/2013/related/acts/5.pdf"
    ],
    "text": "Act 512 §5 and the certified 4 December 2026 chapter match across 425 normalised characters in §118.165(1)(c)–(d). The chapter lists four subsequent Acts. 1989 Act 336 §227d concerns returning home, 1995 Act 27 §3949 and 1997 Act 27 §2789 address subsection (2), and 2009 Act 41 §4 addresses (1)(e). No change to (c) or (d) was identified. Verify the 1989 scan because the letter is unclear in extraction. Act 512 records publication on 18 May 1984. The historical §991.11 text on pp 5547–5548 supports 19 May as a candidate commencement, subject to scan and exception review.",
    "question": "Check the scanned columns, special commencement provisions and subsequent orders before accepting 19 May 1984. Distinguish the 4 December chapter from the future-dated HTML. Compare the new FAQ only against the old FAQ.",
    "cite": "Wis. Stat. §§118.165(1)(c)–(d), 115.30(3) • certified PDF editions and DPI FAQ"
  },
  "US-AL": {
    "links": [
      "https://alison.legislature.state.al.us/code-of-alabama?section=16-28-5&tab=code-of-alabama",
      "https://archive.org/details/alabamaschoolcod0000vari",
      "https://archive.org/details/alabama-acts-1926_1927",
      "https://www.alabamaachieves.org/wp-content/uploads/2021/01/Packet-for-Disposing-of-School-Property.pdf#page=9"
    ],
    "text": "The Legislature’s current §16-28-5 cites both 1927 §303 and 1940 Title 52 §300. The certificate, three hours daily, 140 days per calendar year, advance statement and daily records are consistent with the earlier evidence. The 1 October 1927 proclamation dates the historical code only. Check the intervening text, including the filing recipient and reporting duty.",
    "question": "Compare the page images and Code of Alabama 1940, volume 8, Title 52 §300, with §16-28-5. Record intervening amendments or continuity before assigning an operative date."
  },
  "US-NY": {
    "links": [
      "https://www.counsel.nysed.gov/sites/counsel/files/rulesandregs/terms-covid-19-ix_0.pdf",
      "https://www.regents.nysed.gov/sites/regents/files/721brca7.pdf",
      "https://dos.ny.gov/system/files/documents/2021/07/072821.pdf#page=29",
      "https://dos.ny.gov/system/files/documents/2026/01/010726.pdf",
      "https://dos.ny.gov/system/files/documents/2026/06/060326.pdf",
      "https://dos.ny.gov/system/files/documents/2026/09/093026.pdf",
      "https://www.regents.nysed.gov/sites/regents/files/1226brca2.pdf"
    ],
    "text": "The Department’s amendment text and July 2021 Regents materials place §100.10(h)(2-a) relief in 2019–20 and 2020–21, conditional on achieving IHIP learning outcomes. Exclude this exception from current assessment logic. The 2027 agenda cannot establish adoption. Recheck the operative Title 8 supplement and later filings.",
    "question": "Verify the current official Title 8 supplement, emergency filings and adoption history under §100.10(c) and (h). Test August receipt and alternate-year narrative assessment before signing."
  }
}$notes$::jsonb))
 select case when p is null then x else x||jsonb_build_object(
 'review','4.8P.24 · Technical evidence only. '||(p->>'text'),
 'reviewQuestion',p->>'question','citation',coalesce(p->>'cite',x->>'citation'),
 'sources',(select jsonb_agg(link order by seq) from
 (select link,min(i) seq from jsonb_array_elements_text((p->'links')||(x->'sources')) with ordinality t(link,i) group by link) links),
 'checks',(select coalesce(jsonb_agg(case
 when j='US-WI' and entry->'ids' ? 'term' then entry||jsonb_build_object('cite','Wis. Stat. §118.165(1)(c)–(d) • 4 December chapter','note',p->>'text','links',p->'links')
 when j='US-WI' and entry->'ids' ? 'annual' then entry||jsonb_build_object('cite','Wis. Stat. §115.30(3) and DPI FAQ','links',p->'links','note','Review 15 October and distinguish the guidance for later withdrawal. Check district updates independently.')
 when j='US-NY' and entry->'ids' ? 'annual' then entry||jsonb_build_object('note',coalesce(entry->>'note','')||' '||(p->>'text'),'links',(p->'links')||(entry->'links'))
 when j='US-AL' and entry->'ids' ? 'tutor' then entry||jsonb_build_object('note',p->>'text','links',(p->'links')||(entry->'links'))
 else entry end order by pos),'[]'::jsonb) from jsonb_array_elements(x->'checks') with ordinality c(entry,pos))
 ) end
 from authority_enrolment_private.currency_review_p23() x left join updates on j=x->>'region'
$$;
revoke all on function authority_enrolment_private.currency_review() from public,anon,authenticated,service_role;
do $verify$
begin
 if (select count(*) from authority_enrolment_private.currency_review())<>63
 or (select count(*) from authority_enrolment_private.currency_review() x where x->>'review' like '4.8P.24%')<>3
 or exists(select x-ARRAY['review','reviewQuestion','citation','sources','checks'] from authority_enrolment_private.currency_review() x
 except select x-ARRAY['review','reviewQuestion','citation','sources','checks'] from authority_enrolment_private.currency_review_p23() x)
 or exists(select from authority_enrolment_private.staff s cross join lateral jsonb_array_elements(authority_enrolment_private.regulatory_register(s.authority_id)) t where active and is_registrar and (t#>>'{release,state}' is distinct from 'Quarantined' or t#>>'{release,canStage}' is distinct from 'false')) then raise exception 'Evidence or quarantine invariant failed';end if;
end $verify$;
commit;
