-- Monitor the current section and replacement consultation file without rewriting pinned framework citations.
create or replace view authority_enrolment_private.watch_sources with (security_invoker=true) as
 select distinct on (jurisdiction,source_id) jurisdiction,source_id,version,
 case when source_id='GB-ENG-8' and version=1 then replace(url,'__pdf#','__pdf-1#')
      when source_id='GB-ENG-7' and version=1 then 'https://www.legislation.gov.uk/ukpga/2026/21/section/38'
      else url end as url,title,status,kind
 from authority_enrolment_private.legal_sources order by jurisdiction,source_id,version desc;

-- Require explicit disposition of detected edits before approving guidance based on the source.
create function authority_enrolment_private.require_watch_review() returns trigger language plpgsql set search_path='' as $$
begin
 if new.action='approve' and exists(
  select from authority_enrolment_private.watch_log h where h.outcome='changed'
   and h.jurisdiction=new.profile and h.source_id=new.source_record->>'source_id'
   and h.version=(new.source_record->>'version')::int
   and not exists(select from authority_enrolment_private.watch_reviews r
    where r.authority_id=new.authority_id and r.run_id=h.run_id and r.jurisdiction=h.jurisdiction
     and r.source_id=h.source_id and r.version=h.version))
 then raise exception using errcode='PT409',message='Review the detected source edit first';end if;
 return new;
end $$;
revoke all on function authority_enrolment_private.require_watch_review() from public,anon,authenticated,service_role;
create trigger verify_watch_review before insert on authority_enrolment_private.change_events
 for each row execute function authority_enrolment_private.require_watch_review();
