-- Staging only. Keep related material readable, scope nominations to the reviewed document types.
do $scope$
declare src text;
begin
 if position('owvxggviughmpursepof.supabase.co' in pg_get_functiondef('authority_enrolment_private.dispatch_watch()'::regprocedure))=0 then raise exception 'Staging only'; end if;
 src:=pg_get_functiondef('authority_enrolment_private.recovery_report(uuid)'::regprocedure);
 if strpos(src,'Context only · different document')>0 then return;end if;
 if strpos(src,'US-WI-DPI-FAQ-P22')=0 or strpos(src,'''eligible'',o.eligible,')=0 or strpos(src,'''lead'',case when s.source_id')=0 or strpos(src,'from health o where s.issue')=0 then raise exception 'Unexpected recovery implementation'; end if;
 if exists(select from authority_enrolment_private.source_actions where source_id in ('AU-ACT-KB',
 'AU-NT-KB',
 'AU-NT-PROGRAM-KB',
 'AU-SA-KB',
 'AU-TAS-ASSURANCE-KB',
 'GB-NIR-KB',
 'US-CA-KB',
 'US-CT-ROUTE-KB',
 'US-DE-KB',
 'US-HI-FILING-KB',
 'US-MS-KB',
 'US-NY-9',
 'US-NY-QA-KB',
 'US-TN-KB',
 'US-WI-FILING-KB',
 'US-WI-KB')) then raise exception 'Review existing actions first';end if;
 src:=replace(src,'from health o where s.issue',$extra$from health o cross join lateral (select
 s.source_id not in ('AU-ACT-KB',
 'AU-NT-KB',
 'AU-NT-PROGRAM-KB',
 'AU-SA-KB',
 'AU-TAS-ASSURANCE-KB',
 'GB-NIR-KB',
 'US-CA-KB',
 'US-CT-ROUTE-KB',
 'US-DE-KB',
 'US-HI-FILING-KB',
 'US-MS-KB',
 'US-NY-9',
 'US-NY-QA-KB',
 'US-TN-KB',
 'US-WI-FILING-KB',
 'US-WI-KB')
 or (s.source_id,o.source_id) in (('US-CT-ROUTE-KB','US-CT-PA26-37-P22'),('US-WI-KB','US-WI-DPI-FAQ-P22'))
 or (s.source_id,s.version,s.url,o.source_id,o.version,o.url)=('US-HI-FILING-KB',1,'https://hawaiipublicschools.org/wp-content/uploads/FAQ-02-2026.pdf','US-HI-ASSURANCE-KB',1,'https://hawaiipublicschools.org/wp-content/uploads/FAQ-DOE-02-2026.pdf')
 as ok) scoped where s.issue$extra$);
 src:=replace(src,'''eligible'',o.eligible,','''eligible'',o.eligible and scoped.ok,');
 src:=replace(src,'''lead'',case when s.source_id','''lead'',case when not scoped.ok then ''Context only · different document'' when s.source_id');
 src:=replace(src,'order by o.eligible desc','order by (o.eligible and scoped.ok) desc');
 execute src;
end $scope$;
