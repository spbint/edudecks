begin;
-- Fail closed for the two staging reference records. Recovery actions read this
-- same function again on nomination and verification. No release gate is changed.
do $scope$
declare src text; needle text:='from health o where s.issue and o.jurisdiction=s.jurisdiction';
begin
 if position('owvxggviughmpursepof.supabase.co' in pg_get_functiondef('authority_enrolment_private.dispatch_watch()'::regprocedure))=0 then raise exception 'Staging only'; end if;
 src:=pg_get_functiondef('authority_enrolment_private.recovery_report(uuid)'::regprocedure);
 if strpos(src,'US-WI-DPI-FAQ-P22')>0 then return;end if;
 if strpos(src,needle)=0 then raise exception 'Unexpected recovery options'; end if;
 src:=replace(src,needle,needle||$extra$
 and (o.source_id not in ('US-CT-PA26-37-P22','US-WI-DPI-FAQ-P22') or
   (o.version=1 and (s.source_id,s.version,s.url,o.source_id,o.url) in (
   ('US-CT-ROUTE-KB',1,'https://www.cga.ct.gov/2026/act/Pa/pdf/2026PA-00037-R00HB-05468-PA.PDF','US-CT-PA26-37-P22','https://prdext2.cga.ct.gov/2026/ACT/PA/PDF/2026PA-00037-R00HB-05468-PA.PDF'),
   ('US-WI-KB',2,'https://dpi.wi.gov/sites/default/files/imce/parental-education-options/Home-Based/home-faq-2022-9.pdf','US-WI-DPI-FAQ-P22','https://dpi.wi.gov/media/27643/download?inline'))))
$extra$);
 execute src;
end $scope$;
-- Staging only. Independent, unassigned research records. No rule or decision updates.
do $check$
declare before_set jsonb;
begin
 if position('owvxggviughmpursepof.supabase.co' in pg_get_functiondef('authority_enrolment_private.dispatch_watch()'::regprocedure))=0 then raise exception 'Staging only'; end if;
 lock table authority_enrolment_private.legal_sources in share row exclusive mode;
 select jsonb_agg(to_jsonb(g) order by source_id) into before_set from authority_enrolment_private.watch_groups g where source_id not in ('US-CT-PA26-37-P22','US-WI-DPI-FAQ-P22');
 if jsonb_array_length(before_set)<>118 then raise exception 'Check baseline';end if;
 insert into authority_enrolment_private.legal_sources(jurisdiction,source_id,version,title,kind,scope_note,status,url,researched_on,review_due) values
 ('US-CT','US-CT-PA26-37-P22',1,'Connecticut Public Act 26-37 • legislature PDF','legislation','Comparison only for the parent-managed learning Act. Confirm sections and operative dates.','reference','https://prdext2.cga.ct.gov/2026/ACT/PA/PDF/2026PA-00037-R00HB-05468-PA.PDF',date '2026-12-22',date '2027-03-22'),
 ('US-WI','US-WI-DPI-FAQ-P22',1,'Wisconsin DPI • Home-Based Private Educational Program FAQ (Word)','guidance','Compare DPI FAQ coverage and filing instructions. This is not the sample PI-1206 form.','reference','https://dpi.wi.gov/media/27643/download?inline',date '2026-12-22',date '2027-03-22')
 on conflict do nothing;
 if (select jsonb_agg(to_jsonb(g) order by source_id) from authority_enrolment_private.watch_groups g where source_id not in ('US-CT-PA26-37-P22','US-WI-DPI-FAQ-P22')) is distinct from before_set or
 (select count(*) from authority_enrolment_private.watch_groups where shard=0 and version=1 and status='reference' and (jurisdiction,source_id,url) in (('US-CT','US-CT-PA26-37-P22','https://prdext2.cga.ct.gov/2026/ACT/PA/PDF/2026PA-00037-R00HB-05468-PA.PDF'),('US-WI','US-WI-DPI-FAQ-P22','https://dpi.wi.gov/media/27643/download?inline')))<>2
 or exists(select from authority_enrolment_private.framework_sources where source_id in ('US-CT-PA26-37-P22','US-WI-DPI-FAQ-P22')) then raise exception 'Unexpected source or framework change';end if;
end $check$;
commit;
