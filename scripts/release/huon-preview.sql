begin read only;
set local search_path=authority_enrolment_private,pg_catalog;
with rules as materialized (
 select p.profile,p.revision,r->>'id' rule_id,r->>'mode' mode,coalesce(r->'when','{}') facts,
 r->'window' w,r#>>'{window,calculation}' calc
 from preview_packs p join statutory_checks() s on s.region=p.profile
 cross join lateral jsonb_array_elements(p.rules) r where p.revision=1
), scenarios as (
 select *,case calc when 'approval_anniversary' then date '2028-10-01'
 when 'qld_report' then date '2028-02-29'
 when 'three_months_before' then date '2028-01-30'
 when 'three_months_after' then date '2028-07-30'
 when 'last_february_friday' then date '2028-02-25'
 else case when calc is null then date '2028-04-30'+(w->>'end')::int
 else ('2028-'||calc)::date end end deadline,
 case when w is null then '{}'::jsonb when calc='approval_anniversary' then '{"us_approval":"2027-04-30","us_year":"2028-01-01"}'::jsonb
 else jsonb_build_object(w->>'anchor','2028-04-30') end dates
 from rules
), inputs as (
 select s.*,test,day_at,params from scenarios s
 cross join lateral (values
  ('matched',coalesce(deadline,date '2027-01-01'),jsonb_build_object('facts',facts,'dates',dates)),
  ('unspecified',date '2027-01-01','{}'::jsonb),
  ('missing_date',deadline,jsonb_build_object('facts',facts)),
  ('late',deadline+1,jsonb_build_object('facts',facts,'dates',dates)),
  ('local_on',date '2027-01-01',jsonb_build_object('facts',facts,'local',jsonb_build_object(rule_id,true)))
 ) t(test,day_at,params)
 where day_at is not null and (test<>'local_on' or mode='local')
), runs as materialized (
 select i.*,evaluate_pack(profile,revision,day_at,params) result from inputs i
), observed as (
 select runs.*,item->>'status' status,(item->>'due')::date due,item->>'reason' reason
 from runs left join lateral jsonb_array_elements(result->'items') item on item->>'id'=rule_id
) , assertions as (
 select *,coalesce(
 result->'preview'='true'::jsonb and result->>'profile'=profile
 and status is not null and nullif(reason,'') is not null
 and due is not distinct from (case when test in ('matched','late') then deadline end)
 and case
 when test='local_on' then status='local'
 when test='late' then status='review'
 when test='missing_date' then status=case when calc='qld_report' then 'required' else 'review' end
 when profile='US-CT' and day_at<date '2027-07-01' and rule_id in ('withdraw','clearance','intent') then status='outside'
 when test='unspecified' and (facts<>'{}' or w is not null) then status='review'
 when (profile='US-AR' and rule_id='late') or (profile='US-CO' and rule_id like 'evaluation_%')
 or (profile='US-NE' and rule_id in ('annual','late')) then status='review'
 when w is not null then status in ('required','in_window')
 when mode='prohibited' then status='blocked'
 when mode='local' then status='disabled'
 else status=mode end,false) ok
 from observed
)
select count(*) checks,count(distinct profile) regions,count(*) filter(where not ok) failed,
 count(*)=1162 and count(distinct (profile,rule_id,test))=1162 and count(distinct profile)=63 and bool_and(ok) passed,
 jsonb_agg(jsonb_build_array(profile,rule_id,test,status,due)) filter(where not ok) exceptions
from assertions;
rollback;
