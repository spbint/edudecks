-- Run by itself in a fresh staging SQL editor as the migration owner.
-- Read-only. Raises on first failure. Empty visibility is a negative check only.
begin read only;
set local search_path = pg_catalog;
do $checks$
declare
  client_api constant regprocedure[] := array[
    'public.authority_review_bundle(uuid,integer,uuid,text,uuid,uuid,timestamptz,jsonb,text,jsonb,jsonb)', 'public.authority_review_files(uuid,integer)',
    'public.authority_review_roster(uuid)', 'public.authority_review_planning(uuid,text,jsonb)',
    'public.authority_my_workspaces()', 'public.authority_open_enrolment(uuid,text,text,uuid)',
    'public.authority_preview_invitation(text)', 'public.authority_claim_invitation(text)',
    'public.authority_reissue_invitation(uuid)', 'public.authority_close_enrolment(uuid)',
    'public.authority_reassign_enrolment(uuid,uuid,integer)', 'public.authority_review_queue()',
    'public.authority_review_read(uuid)', 'public.authority_review_write(uuid,integer,uuid,text,jsonb)',
    'public.authority_review_learners(uuid)', 'public.authority_review_samples(uuid,uuid)',
    'public.authority_review_submit(uuid,integer,uuid,text,uuid,uuid,timestamptz,jsonb,text)',
    'public.authority_review_receipt(uuid)', 'public.authority_review_image(uuid)'
  ]::regprocedure[];
  mail_api constant regprocedure[] := array[
    'public.authority_review_dispatch(uuid)', 'public.authority_review_ack(uuid)',
    'public.authority_invite_matches(text,text)', 'public.authority_reserve_signin(text,text)'
  ]::regprocedure[];
  predicates constant regprocedure[] := array[
    'authority_enrolment_private.staff_has_access(uuid,boolean)',
    'authority_enrolment_private.is_active_guardian(uuid)',
    'authority_enrolment_private.case_metadata_access(uuid)'
  ]::regprocedure[];
  fn regprocedure; rel regclass; actor text;
begin
  -- Exact signatures above fail on missing functions. Include shadow overloads too.
  for fn in
    select p.oid::regprocedure from pg_proc p where
      p.pronamespace='authority_enrolment_private'::regnamespace or
      (p.pronamespace='public'::regnamespace and (starts_with(p.proname,'authority_review_')
        or p.proname in (select proname from pg_proc where oid=any(client_api||mail_api))))
  loop
    if has_function_privilege('anon',fn,'EXECUTE')
       or has_function_privilege('authenticated',fn,'EXECUTE') is distinct from (fn=any(client_api||predicates))
       or has_function_privilege('service_role',fn,'EXECUTE') is distinct from (fn=any(mail_api)) then
      raise exception 'Unexpected governance function grants on %',fn;
    end if;
  end loop;
  foreach actor in array array['anon','authenticated','service_role'] loop
    if has_schema_privilege(actor,'authority_enrolment_private','USAGE,CREATE') then
      raise exception 'Unexpected private schema access for %',actor;
    end if;
    foreach rel in array array[
      'authority_enrolment_private.files','authority_enrolment_private.alerts','authority_enrolment_private.plans','authority_enrolment_private.requirements',
      'authority_enrolment_private.enrolments', 'authority_enrolment_private.events',
      'authority_enrolment_private.review_events', 'authority_enrolment_private.assignment_events',
      'authority_enrolment_private.submission_receipts'
    ]::regclass[] loop
      if not (select relrowsecurity from pg_class where oid=rel)
         or has_table_privilege(actor,rel,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
         or has_any_column_privilege(actor,rel,'SELECT,INSERT,UPDATE,REFERENCES') then
        raise exception 'Missing RLS or unexpected direct access on % for %',rel,actor;
      end if;
    end loop;
  end loop;
end;
$checks$;
set local request.jwt.claims = '{}';
set local role authenticated;
do $scope$
begin
  if auth.uid() is not null then raise exception 'Expected a session without a user'; end if;
  if public.authority_review_queue() is distinct from '[]'::jsonb then
    raise exception 'Unidentified user must see an empty JSON array';
  end if;
end;
$scope$;
select 'PASS • grants, RLS and null-user denial only. Signed-in testing still required.' as result;
rollback;
