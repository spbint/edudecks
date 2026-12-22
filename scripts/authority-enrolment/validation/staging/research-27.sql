-- Dossier metadata only, for the historical origin of 118.165(1)(c)-(d).
-- Never assign this date to a live rule, a filing form or Chapter 115.
begin;
do $guard$
begin
 if strpos(pg_get_functiondef('authority_enrolment_private.dispatch_watch()'::regprocedure),'owvxggviughmpursepof.supabase.co')=0
 or to_regprocedure('authority_enrolment_private.currency_review_p26()') is not null
 or (select count(*) from authority_enrolment_private.currency_review() x where x->>'region'='US-WI' and x->>'review' like '4.8P.26%' and x->>'rule'='term' and x->>'status'='T' and x->>'date' is null)<>1
 or exists(select from authority_enrolment_private.regulatory_reviews where region='US-WI') then raise exception 'Unexpected baseline';end if;
end $guard$;
alter function authority_enrolment_private.currency_review() rename to currency_review_p26;
create function authority_enrolment_private.currency_review() returns setof jsonb language sql immutable set search_path='' rows 63 as $$
 with research as (select
 '4.8P.27 · Historical derivation for §118.165(1)(c)–(d) only. Act 512 §5 created the criteria. Publication on 18 May 1984 is printed in the Act. The two-page Act ends with §8, with no separate effective date identified in the extracted text. Historical §35.095(3)(b) governs the publication date and §991.11 supplies the next-day default, giving 19 May 1984. The certified 4 December 2026 chapter matches both clauses. Later amendments checked concern other paragraphs. The scans require independent confirmation. This research date is not an approved rule date.'::text as note,
 '["https://docs.legis.wisconsin.gov/1983/statutes/statutes/35.pdf#page=4","https://docs.legis.wisconsin.gov/1983/statutes/statutes/991.pdf","https://github.com/spbint/edudecks/actions/runs/50970861627"]'::jsonb as links)
 select case when x->>'region'='US-WI' then x||jsonb_build_object(
 'review',note,'status','D','date','1984-05-19','gapReview','Research reconciled · independent confirmation pending',
 'reviewQuestion','Review the original scan, the commencement derivation and the scope of the term and curriculum clauses. Preserve the religious qualification. No approval or release has occurred.',
 'sources',(x->'sources')||links,'checks',(select jsonb_agg(case when entry->'ids' ? 'term' then entry||jsonb_build_object('note',note,'links',(entry->'links')||links) else entry end order by pos) from jsonb_array_elements(x->'checks') with ordinality c(entry,pos)))
 else x end from authority_enrolment_private.currency_review_p26() x cross join research
$$;
revoke all on function authority_enrolment_private.currency_review() from public,anon,authenticated,service_role;
do $guard$
begin
 if (select count(*) from authority_enrolment_private.currency_review())<>63 or
 (select count(*) from authority_enrolment_private.currency_review() x where x->>'gapReview' like 'Open%')<>2 or
 exists(select x from authority_enrolment_private.currency_review_p26() x where x->>'region'<>'US-WI' except select x from authority_enrolment_private.currency_review() x) or
 exists(select from authority_enrolment_private.staff s cross join lateral jsonb_array_elements(authority_enrolment_private.regulatory_register(s.authority_id)) t where active and is_registrar and (t#>>'{release,state}' is distinct from 'Quarantined' or t#>>'{release,canStage}' is distinct from 'false')) then raise exception 'Unexpected review change';end if;
end $guard$;
commit;
