begin;
set local search_path=authority_enrolment_private,pg_catalog;
do $$
declare report jsonb:=regulatory_register(gen_random_uuid());
begin
 if (with baseline as (
  select x->>'region' j,i from currency_review_p9() x,jsonb_array_elements(x->'manual') m,jsonb_array_elements_text(m->'ids') i
 ), checked as (
  select x->>'jurisdiction' j,i,e,x#>'{audit,dossier}' d from jsonb_array_elements(report) x,
  jsonb_array_elements(x#>'{audit,checkpoint,currency,checks}') e,jsonb_array_elements_text(e->'ids') i
 ), pending as (
  select x->>'region' j,i from currency_review() x,jsonb_array_elements(x->'manual') m,jsonb_array_elements_text(m->'ids') i
 )
 select count(*)<>65 or count(distinct (j,i))<>65 or count(*) filter(where e->>'level'='Text')<>11
 or bool_or(e->>'region' is distinct from j or not (d ? i) or coalesce(e->>'level','') not in ('Text','Procedure','Indexed','Partial')
  or coalesce(e#>>'{links,0}','') not like 'https://%' or length(coalesce(e->>'note',''))<35)
 or exists(select * from baseline except select j,i from checked)
 or exists(select j,i from checked where e->>'level'<>'Text' except select * from pending)
 or exists(select * from pending except select j,i from checked where e->>'level'<>'Text')
 from checked) then raise exception 'Rule review coverage changed';end if;
 if (select count(*) from jsonb_array_elements(report) x where x#>>'{audit,checkpoint,currency,reviewQuestion}' is not null)<>17
 or exists(select from jsonb_array_elements(report) x where (x#>>'{audit,checkpoint,finding}'='Verify') is distinct from (x#>>'{audit,checkpoint,currency,reviewQuestion}' is not null))
 or has_function_privilege('authenticated','currency_review_p9()','execute')
 or has_table_privilege('authenticated','preview_packs','select')
 or not exists(select from preview_packs where profile='US-CA' and rules::text like '%15 schooldays%' and rules::text like '%bilingual%')
 or not exists(select from preview_packs where profile='US-LA' and rules::text like '%as of day 30%')
 or not exists(select from preview_packs where profile='US-HI' and rules::text like '%new local public school%')
 or exists(select from preview_packs p join preview_packs_p9 q using(profile,revision)
   where (select jsonb_agg(r-'label'-'basis' order by pos) from jsonb_array_elements(p.rules) with ordinality t(r,pos))
   is distinct from (select jsonb_agg(r-'label'-'basis' order by pos) from jsonb_array_elements(q.rules) with ordinality t(r,pos)))
 then raise exception 'Independent review mapping, permission or preview drift';end if;
 if (select count(*) from currency_review() x,jsonb_array_elements(x->'manual') m,jsonb_array_elements_text(m->'ids'))<>54
 or (select count(*) from currency_review() x where x ? 'gapReview')<>5
 or (select count(*) from currency_review() x where x->>'gapReview' like 'Open%')<>3
 or not exists(select from currency_review() x where x->>'region'='US-AR' and x->>'date'='2021-07-28')
 or not exists(select from currency_review() x where x->>'region'='US-CO' and x->>'date'='2009-05-21')
 or not exists(select from jsonb_array_elements(report) x where x->>'jurisdiction'='US-NV'
  and x#>>'{audit,dossier,notice_2,label}' like 'File within 10 days%'
  and x#>>'{audit,dossier,notice_3,label}' like 'File within 30 days%'
  and x#>>'{audit,checkpoint,analysis}' like '%alternatives%')
 then raise exception 'Source recovery checkpoint drift'; end if;
 if (with old_map as (select x->>'region' region,i from currency_review_p8() x,jsonb_array_elements(x->'manual') m,jsonb_array_elements_text(m->'ids') i),
 actual as (select x->>'jurisdiction' region,e,i,x#>'{audit,dossier}' d from jsonb_array_elements(report) x,
 jsonb_array_elements(x#>'{audit,checkpoint,currency,recovery}') e,jsonb_array_elements_text(e->'ids') i)
 select count(*)<>103 or count(distinct (region,i))<>103 or count(distinct e->>'original')<>43
  or count(*) filter(where e->>'primary'='true')<>39
  or bool_or(e->>'region' is distinct from region or not (d ? i) or coalesce(e->>'url','') not like 'https://%'
    or coalesce(e->>'extra','https://none') not like 'https://%' or length(coalesce(e->>'review',''))<35)
  or exists((select region,i from old_map except select region,i from actual)
    union all (select region,i from actual except select region,i from old_map))
 from actual) then raise exception 'Incomplete recovery inventory';end if;
 if (select count(distinct x->>'region') from currency_review() x)<>63
 or has_function_privilege('authenticated','currency_review()','execute')
 or has_function_privilege('anon','currency_review()','execute')
 or exists(select from jsonb_array_elements(report) x
   cross join lateral (select x#>'{audit,checkpoint,currency}' c) v
   where c->>'region' is distinct from x->>'jurisdiction'
    or c->>'rule' is distinct from x#>>'{audit,checkpoint,rule}'
    or coalesce(c->>'status','') not in ('G','T','P','V','D')
    or ((c->>'status' in ('P','D')) is distinct from (c->>'date' is not null))
    or coalesce(c#>>'{sources,0}','') not like 'https://%'
    or length(coalesce(c->>'review',''))<40
    or exists(select from jsonb_array_elements(c->'manual') m,jsonb_array_elements_text(m->'ids') i
       where not (x#>'{audit,dossier}' ? i)))
 or (select count(*) from currency_review() x where x->>'date' is not null)<>28
 or not exists(select from currency_review() x where x->>'region'='US-NH' and x->>'date'='2026-07-01')
 or not exists(select from currency_review() x where x->>'region'='AU-VIC' and x->>'date'='2017-06-25')
 or not exists(select from currency_review() x where x->>'region'='US-SC' and x->>'citation' like '%429%')
 or not exists(select from preview_packs p where p.profile='US-UT' and p.rules::text like '%7 May 2025%')
 or not exists(select from jsonb_array_elements(report) x where x->>'jurisdiction'='US-DE' and x#>>'{audit,checkpoint,analysis}' like '%30 September%')
 then raise exception 'Currency, permissions or transition evidence';end if;
 if (select count(*) from provision_review() v, jsonb_each(v.entries) e where e.value ? 'dateUrl')<>8
 or (select count(*) from provision_review() v where v.finding ?& array['timing','action','source','title'])<>17
 or exists(select from provision_review_p5() p join provision_review() v using(region),jsonb_each(p.entries) e
   where case when e.value->>'kind'='Secondary text' then
     v.entries#>>array[e.key,'kind'] is distinct from 'Legislation'
     or coalesce(v.entries#>>array[e.key,'url'],'') not like 'https://%'
     or coalesce(v.entries#>>array[e.key,'dateUrl'],'') not like 'https://%'
     or v.entries#>>array[e.key,'scope'] is null
    else v.entries->e.key is distinct from e.value end)
 or (select count(*) from jsonb_array_elements(report) x where x#>>'{audit,checkpoint,evidence,recheck,action}' is not null)<>17
 or has_function_privilege('authenticated','provision_review_p5()','execute')
 then raise exception 'Consolidation regression';end if;
 if (select count(distinct region) from provision_review())<>63
  or has_function_privilege('authenticated','provision_review()','execute')
  or has_function_privilege('anon','provision_review()','execute')
  or (select count(*) from provision_review() v cross join lateral jsonb_each(entries))<>213
  or exists(select from provision_review() v join legislative_points() e using(region)
   cross join lateral jsonb_each(v.entries) t(k,x)
   where not e.routes ? k or e.locators ? k or nullif(x->>'cite','') is null
    or x->>'kind' not in ('Legislation','Guidance','Product or local choice')
    or (x->>'kind'<>'Product or local choice' and coalesce(x->>'url','') not like 'https://%'))
  or exists(select from jsonb_array_elements(report) j cross join lateral
    jsonb_object_keys(j#>'{audit,checkpoint,evidence,routes}') k
    where nullif(j#>>array['audit','checkpoint','evidence','locators',k],'') is null)
  or exists(select from jsonb_array_elements(report) j where
   (j#>>'{audit,checkpoint,finding}'='Verify') is distinct from
   (j#>>'{audit,checkpoint,evidence,recheck,remaining}' is not null))
  or not exists(select from preview_packs p cross join lateral jsonb_array_elements(p.rules) r
   where p.profile='AU-QLD' and r->>'id'='surrender' and r->>'basis' like '%certificate within 14 days%provisional registration%')
  then raise exception 'Provision scope, route, hold or permissions regression';end if;
 if (select sum((select count(*) from jsonb_object_keys(routes))) from legislative_points())<>460
  or exists(select from legislative_points() e join preview_packs p on p.profile=e.region and revision=1
    cross join lateral jsonb_array_elements(p.rules) r
    where r->>'mode'<>'safeguard' and not exists(select from framework_sources f
      where f.jurisdiction=e.region and f.revision=1 and f.source_id=e.routes->>(r->>'id')))
  or exists(select from legislative_points() e cross join lateral jsonb_object_keys(e.locators) k where not e.routes ? k)
  or (select count(*) from legislative_points())<>63
  or (select count(distinct region) from legislative_points())<>63
  or has_function_privilege('authenticated','legislative_points()','execute')
  or has_table_privilege('authenticated','preview_packs','select')
  or (select count(*) from jsonb_array_elements(report) r where r#>>'{audit,checkpoint,finding}'='Verify')<>17
  or exists(select from jsonb_array_elements(report) r where
    r#>>'{audit,checkpoint,evidence,region}' is distinct from r->>'jurisdiction'
    or r#>>'{audit,checkpoint,evidence,url}' not like 'https://%'
    or (r#>>'{audit,unmapped}')::int<>0 or (r#>>'{audit,violations}')::int<>0)
  or jsonb_array_length(report)<>63 or (select count(distinct region) from statutory_checks())<>63
  or has_function_privilege('authenticated','statutory_checks()','execute')
  or (select sum((r#>>'{audit,total}')::int) from jsonb_array_elements(report) r)<>523
  or (select count(*) from statutory_checks() where finding='Gap')<>5
  or (select count(*) from statutory_checks() where finding='Verify')<>12
  or exists(select from jsonb_array_elements(report) r where r#>>'{audit,checkpoint,label}' is null
    or r#>>'{audit,enforceable}' is distinct from 'false'
    or not (r#>'{audit,refs}' @> jsonb_build_array(jsonb_build_object('id',r#>>'{audit,checkpoint,source}')))
    or (r#>>'{audit,checkpoint,finding}'<>'Match' and
        (r#>>'{audit,stage}'<>'Investigate' or jsonb_array_length(r#>'{audit,holds}')=0)))
 then raise exception 'Invalid statutory scope, evidence or hold';end if;
end $$;
do $$
declare x record; item jsonb; g int; data jsonb;
begin
 if valid_rule_facts('{"nc_route":4}') or valid_rule_facts('{"nc_route":true}') then raise exception 'Invalid stage accepted';end if;
 for x in select * from (values
 ('US-NC','notice','{"facts":{"nc_route":1}}','required',null),
 ('US-NC','notice','{"facts":{"nc_route":2}}','outside',null),
 ('US-NC','closure','{"facts":{"nc_route":2}}','outside',null),
 ('US-NC','closure','{"facts":{"nc_route":3}}','required',null),
 ('US-NC','notice','{"facts":{"nc_route":3}}','outside',null),
 ('US-NC','annual','{"facts":{"nc_route":3}}','outside',null),
 ('US-NC','results','{"facts":{"nc_route":3}}','required',null),
 ('US-NC','closure','{}','review',null),
 ('US-DE','enrolment','{"dates":{"us_year":"2027-01-01"}}','required','2027-09-30'),
 ('US-DE','attendance','{"dates":{"us_year":"2027-01-01"}}','required','2027-07-31'),
 ('US-SD','transition','{"facts":{"sd_route":3}}','review',null),
 ('US-SD','transition','{"facts":{"sd_route":3},"dates":{"sd_transition":"2026-12-02"}}','in_window','2027-01-01'),
 ('US-SD','transition','{"facts":{"sd_route":3},"dates":{"sd_transition":"2026-12-01"}}','review','2026-12-31'),
 ('US-SD','transition','{"facts":{"sd_route":2}}','outside',null),
 ('US-NE','annual','{"facts":{"ne_late":false},"dates":{"us_year":"2027-01-01"}}','review','2027-07-15'),
 ('US-NE','late','{"facts":{"ne_late":true}}','review',null),
 ('US-AR','late','{"facts":{"ar_late":true}}','review',null)
 ) t(region,id,inputs,status,due) loop
 select r into strict item from jsonb_array_elements(evaluate_pack(x.region,1,'2027-01-01',x.inputs::jsonb)->'items') r where r->>'id'=x.id;
 if item->>'status' is distinct from x.status or item->>'due' is distinct from x.due then raise exception 'Unexpected outcome % % %',x.region,x.id,item;end if;
 end loop;
 foreach g in array array[3,5,7,9,11] loop
 data:=evaluate_pack('US-CO',1,'2027-01-01',jsonb_build_object('facts',jsonb_build_object('grade',g)));
 select r into strict item from jsonb_array_elements(data->'items') r where r->>'id'='evaluation_'||g;
 if item->>'status'<>'review' or item->>'basis' not like '%percentile 13%' or jsonb_array_length(item->'choices')<>2 then raise exception 'Colorado %',g;end if;
 end loop;
 if exists(select from preview_packs_p3 p cross join lateral jsonb_array_elements(p.rules) r where p.profile='US-NC' and r->>'id'='closure') then raise exception 'Changed historical scenario';end if;
end $$;
rollback;
