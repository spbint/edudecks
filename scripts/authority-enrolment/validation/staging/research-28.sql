-- Staging research only. Never modify operational rules, source editions, approvals or quarantine.
begin;
do $guard$
begin
 if strpos(pg_get_functiondef('authority_enrolment_private.dispatch_watch()'::regprocedure),'owvxggviughmpursepof.supabase.co')=0
 or to_regprocedure('authority_enrolment_private.currency_review_p27()') is not null
 or (select count(*) from authority_enrolment_private.currency_review() x where x->>'region' in ('US-AL','US-NY') and x->>'gapReview' like 'Open%' and x->>'date' is null)<>2
 or exists(select from authority_enrolment_private.regulatory_reviews where region in ('US-AL','US-NY')) then raise exception 'Unexpected baseline';end if;
end $guard$;
alter function authority_enrolment_private.currency_review() rename to currency_review_p27;
create function authority_enrolment_private.currency_review() returns setof jsonb language sql immutable set search_path='' rows 63 as $$
 with research(region,note,links) as (values
 ('US-AL','4.8P.26 · The October 1977 date discussed in Ex parte Stewart concerns adoption of the 1975 Code. It cannot establish the original tutor commencement. The UAH finding aid is an archive locator only. Compare the actual Title 52 §300 text before dating the rule. The Legislature’s current §16-28-5 cites both 1927 §303 and 1940 Title 52 §300. The certificate, three hours daily, 140 days per calendar year, advance statement and daily records are consistent with the earlier evidence. The 1 October 1927 proclamation dates the historical code only. Check the intervening text, including the filing recipient and reporting duty. U.S. Department of Education guidance dated 1 November 2017 independently corroborates the certified tutor, instruction time and language requirements. Ogle v. Ogle (1963) quotes adjacent Title 52 §§297 and 301, but does not reproduce §300. Historical continuity stays open.'::text,'["https://www.ed.gov/birth-grade-12-education/education-choice/state-regulation-of-private-and-home-schools/alabama-state-regulations-of-private-and-home-schools","https://law.justia.com/cases/alabama/supreme-court/1963/156-so-2d-345-1.html"]'::jsonb),
 ('US-NY','4.8P.28 · The latest independent secure retrieval returned HTTP 200 from both NYSED guidance URLs, but raw SHA-256 hashes differed from the saved editions. Retain the earlier fingerprints and compare the changed material before use. NYSED Commissioner Decision 13,118 (28 February 1994) confirms §100.10(h)(2) narrative assessments in grades 1–3 and no more often than alternate school years in grades 4–8. State Review Decision 10-089 (2010) confirms §100.10(c) and (g) procedures. A district packet reproduces the original regulation effective 1 July 1988, including the later of four weeks after receipt or 15 August for the IHIP. It is a historical reproduction, not the current official supplement. The 2019–20 and 2020–21 assessment relief is expired and conditional; the 2027 agenda is not an adopted change. Current official text and later filing reconciliation remain open.'::text,'["https://www.counsel.nysed.gov/Decisions/volume33/d13118","https://www.sro.nysed.gov/decision/2010/10-089","https://resources.finalsite.net/images/v1759242335/wheatlandk12nyus/ab0lruse8zyliyu00kw6/HomeschoolInformationPacket.pdf#page=2","https://github.com/spbint/edudecks/actions/runs/50973324545"]'::jsonb))
 select case when r.region is null then x else x||jsonb_build_object(
 'review',r.note,'sources',(x->'sources')||r.links,
 'checks',(select jsonb_agg(case when r.region='US-AL' or entry->'ids' ? 'annual' or entry->'ids' ? 'plan' then entry||jsonb_build_object('note',(entry->>'note')||' '||r.note,'links',(entry->'links')||r.links) else entry end order by pos) from jsonb_array_elements(x->'checks') with ordinality c(entry,pos)))
 end from authority_enrolment_private.currency_review_p27() x left join research r on r.region=x->>'region'
$$;
revoke all on function authority_enrolment_private.currency_review() from public,anon,authenticated,service_role;
do $guard$
begin
 if (select count(*) from authority_enrolment_private.currency_review())<>63
 or (select count(*) from authority_enrolment_private.currency_review() x where x->>'gapReview' like 'Open%')<>2
 or exists(select x from authority_enrolment_private.currency_review_p27() x where x->>'region' not in ('US-AL','US-NY') except select x from authority_enrolment_private.currency_review() x)
 or exists(select from authority_enrolment_private.staff s cross join lateral jsonb_array_elements(authority_enrolment_private.regulatory_register(s.authority_id)) t where active and is_registrar and (t#>>'{release,state}' is distinct from 'Quarantined' or t#>>'{release,canStage}' is distinct from 'false')) then raise exception 'Unexpected review change';end if;
end $guard$;
commit;
