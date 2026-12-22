-- Staging evidence only. No approval, commencement date, binding or release gate changes.
begin;
do $guard$
begin
 if strpos(pg_get_functiondef('authority_enrolment_private.dispatch_watch()'::regprocedure),'owvxggviughmpursepof.supabase.co')=0
 or to_regprocedure('authority_enrolment_private.currency_review_p24()') is not null
 or (select count(*) from authority_enrolment_private.currency_review() x where x->>'review' like '4.8P.24%' and x->>'region' in ('US-AL','US-NY','US-WI'))<>3
 or exists(select from authority_enrolment_private.regulatory_reviews) then raise exception 'Unexpected staging baseline';end if;
end $guard$;
alter function authority_enrolment_private.currency_review() rename to currency_review_p24;
create function authority_enrolment_private.currency_review() returns setof jsonb language sql immutable set search_path='' rows 63 as $$
 with evidence as (select key j,value p from jsonb_each($notes${
  "US-AL": {
    "text": "The October 1977 date discussed in Ex parte Stewart concerns adoption of the 1975 Code. It cannot establish the original tutor commencement. The UAH finding aid is an archive locator only. Compare the actual Title 52 §300 text before dating the rule.",
    "links": [
      "https://law.justia.com/cases/alabama/supreme-court/1999/1970319-1.html",
      "https://archives.uah.edu/repositories/2/archival_objects/35917"
    ]
  },
  "US-NY": {
    "text": "NYSED’s two pages each returned identical HTML on three separate Windows HTTPS checks. Its Q&A describes alternate-year evaluations in grades 4–8. The linked compilation returned HTTP 403. Obtain the current official supplement and check later filings before assigning a date or relying on guidance alone.",
    "links": [
      "https://www.nysed.gov/nonpublic-schools/home-instruction",
      "https://www.nysed.gov/nonpublic-schools/home-instruction-questions-and-answers",
      "https://govt.westlaw.com/nycrr/Document/I3652de29c22211ddb29d8bee567fca9f?viewType=FullText&originationContext=documenttoc&transitionType=CategoryPageItem&contextData=(sc.Default)",
      "https://github.com/spbint/edudecks/actions/runs/50967819214",
      "https://github.com/spbint/edudecks/actions/runs/50967947470"
    ]
  },
  "US-WI": {
    "text": "The certified 4 December chapters connect the programme definition in §115.001(3g) to §118.15(4) and the criteria in §118.165(1). The new Chapter 118 download matches the earlier file. Separate column scans corroborate the historical next-day default and paragraph (f) in 1989 Act 336. The Acts index lists Acts 1 through 247. The latest listed Supreme Court rules order was issued 24 November 2026. Keep 19 May 1984 provisional pending a commencement and exceptions check.",
    "links": [
      "https://www.wicourts.gov/scrules/orders.htm",
      "https://github.com/spbint/edudecks/actions/runs/50964779894",
      "https://github.com/spbint/edudecks/actions/runs/50968249582",
      "https://github.com/spbint/edudecks/actions/runs/50968523325"
    ]
  }
}$notes$::jsonb))
 select case when p is null then x else x||jsonb_build_object(
 'review','4.8P.26 · '||(p->>'text')||' '||replace(replace(x->>'review','4.8P.24 · Technical evidence only. ',''),'Verify the 1989 scan because the letter is unclear in extraction. ',''),
 'sources',(x->'sources')||(p->'links'),
 'checks',(select jsonb_agg(case when j='US-WI' and entry->'ids' ? 'term' then
 entry||jsonb_build_object('level','Text','cite','Wis. Stat. §§115.001(3g), 118.15(4), 118.165(1)(c)–(d) · certified 4 December 2026',
 'note',p->>'text','links',(entry->'links')||(p->'links')) else entry end order by pos)
 from jsonb_array_elements(x->'checks') with ordinality c(entry,pos)))
 ||case when j='US-WI' then jsonb_build_object('status','T','gapReview','Open · current text traced, commencement check outstanding',
 'reviewQuestion','Confirm the day-after-publication analysis for Act 512 and any exceptions or later changes. Keep the operative date unset until verified.') else '{}'::jsonb end end
 from authority_enrolment_private.currency_review_p24() x left join evidence on j=x->>'region'
$$;
revoke all on function authority_enrolment_private.currency_review() from public,anon,authenticated,service_role;
do $check$
begin
 if (select count(*) from authority_enrolment_private.currency_review())<>63
 or (select count(*) from authority_enrolment_private.currency_review() x where x->>'gapReview' like 'Open%')<>3
 or (select count(*) from authority_enrolment_private.currency_review() x where x->>'review' like '4.8P.26%')<>3
 or exists(select x-array['review','sources','checks','status','gapReview','reviewQuestion'] from authority_enrolment_private.currency_review() x
 except select x-array['review','sources','checks','status','gapReview','reviewQuestion'] from authority_enrolment_private.currency_review_p24() x)
 or exists(select from authority_enrolment_private.staff s cross join lateral jsonb_array_elements(authority_enrolment_private.regulatory_register(s.authority_id)) t where active and is_registrar and (t#>>'{release,state}' is distinct from 'Quarantined' or t#>>'{release,canStage}' is distinct from 'false')) then raise exception 'Unexpected review change';end if;
end $check$;
commit;
