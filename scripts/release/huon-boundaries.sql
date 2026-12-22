begin read only;
set local search_path=authority_enrolment_private,pg_catalog;
with cases(profile,id,day_at,params,expected) as (values
 ('AU-TAS','renewal',date '2027-09-16','{"facts":{"continuing":true},"dates":{"expiry":"2027-12-31"}}'::jsonb,'upcoming'),
 ('AU-TAS','renewal','2027-09-17','{"facts":{"continuing":true},"dates":{"expiry":"2027-12-31"}}','in_window'),
 ('AU-TAS','renewal','2027-10-08','{"facts":{"continuing":true},"dates":{"expiry":"2027-12-31"}}','in_window'),
 ('AU-TAS','renewal','2027-10-09','{"facts":{"continuing":true},"dates":{"expiry":"2027-12-31"}}','review'),
 ('AU-TAS','transition','2027-12-24','{"facts":{"tas_y10":true},"dates":{"tas_year":"2027-01-01"}}','required'),
 ('AU-TAS','transition','2027-12-25','{"facts":{"tas_y10":true},"dates":{"tas_year":"2027-01-01"}}','review'),
 ('US-CT','withdraw','2027-06-30','{"facts":{"ct_withdraw":true}}','outside'),
 ('US-CT','withdraw','2027-07-01','{"facts":{"ct_withdraw":true}}','required'),
 ('US-CT','intent','2028-06-30','{"facts":{"ct_covered":true}}','outside'),
 ('US-CT','intent','2028-07-01','{"facts":{"ct_covered":true},"dates":{"us_year":"2028-01-01"}}','required'),
 ('US-CT','intent','2028-07-01','{"facts":{"ct_covered":true},"dates":{"us_year":"2027-01-01"}}','review'),
 ('AU-WA','leaving','2027-01-10','{"facts":{"wa_leaver":true,"wa_new_year":true},"dates":{"departure":"2027-01-01"}}','review'),
 ('US-NC','annual','2027-01-01','{"facts":{"nc_route":3}}','outside'),
 ('US-NC','term','2027-01-01','{"facts":{"nc_route":3}}','outside'),
 ('US-LA','renew','2027-05-01','{"facts":{"la_bese":true,"continuing":true},"dates":{"us_approval":"2027-01-01"}}','review')
), results as (
 select c.*,i->>'status' actual from cases c left join lateral jsonb_array_elements(
 evaluate_pack(profile,1,day_at,params)->'items') i on i->>'id'=c.id
)
select count(*) checks,count(*)=15 and bool_and(expected is not distinct from actual) passed,
 jsonb_agg(to_jsonb(results)) filter(where actual is distinct from expected) failures from results;
rollback;
