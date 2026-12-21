-- Disposable transaction only. No accounts, sign-ins or activation.
begin;
set local search_path=authority_enrolment_private,pg_catalog;
do $$
declare org uuid:=gen_random_uuid(); other uuid:=gen_random_uuid(); rows jsonb; rec record; src jsonb;
begin
 if (select count(*) from jurisdictions where country='AU')<>8 or
 (select count(*) from jurisdictions where country='GB')<>4 or
 (select count(*) from jurisdictions where country='US' and kind='state')<>50 or
 (select count(distinct jurisdiction) from framework_sources)<>63 or
 not exists(select from framework_sources where jurisdiction='US-DC')
 then raise exception 'Coverage mismatch';end if;
 insert into organisations(id,name) values(org,'Local 1'),(other,'Local 2');
 if legislative_directory(org)->>'mapped' is not null then raise exception 'Automatic mapping';end if;
 insert into legislative_events(authority_id,seq,actor,operation,jurisdiction) values(org,1,gen_random_uuid(),'map','AU-TAS');
 insert into legislative_events(authority_id,seq,actor,operation,jurisdiction,source_id,version)
  values(org,2,gen_random_uuid(),'flag','AU-TAS','AU-TAS-1',1);
 if legislative_directory(org)->>'mapped' is distinct from 'AU-TAS'
 or legislative_directory(other)->>'mapped' is not null
 or source_context(org,'AU-TAS',1,current_date)#>>'{0,review_state}' is distinct from 'flagged'
 or source_context(other,'AU-TAS',1,current_date)#>>'{0,operation}' is not null
 then raise exception 'Authority boundary';end if;
 src:=source_context(org,'GB-ENG',1,current_date);
 if (select count(*) from jsonb_array_elements(src) s where s->>'review_state'='watch')<>2
 then raise exception 'Watch list';end if;
 begin
  insert into framework_sources values('US-NY',1,'AU-TAS-1',1);
  raise exception 'Cross-region link accepted';
 exception when foreign_key_violation then null;end;
 insert into legal_sources(jurisdiction,source_id,version,previous_version,title,kind,scope_note,status,url,researched_on,review_due,amendment)
 select jurisdiction,source_id,2,1,title,kind,scope_note,status,url,current_date,current_date+90,'Local amendment test'
 from legal_sources where source_id='AU-TAS-1';
 if source_context(org,'AU-TAS',1,current_date)#>>'{0,review_state}' is distinct from 'amended'
 or source_context(org,'AU-TAS',1,current_date)#>>'{0,version}' is distinct from '1'
 then raise exception 'Amendment history lost';end if;
 begin
  update legal_sources set version=99 where version=1;
  raise exception 'Edited source history';
 exception when sqlstate 'PT409' then null;end;
 for rec in select * from (values
 ('AU-TAS','{"facts":{"continuing":false}}','renewal','outside'),
 ('AU-VIC','{"facts":{"selected":true,"approved_exemption":true}}','area','outside'),
 ('AU-VIC','{"facts":{"selected":true,"approved_exemption":true}}','review','required'),
 ('AU-QLD','{"facts":{"continuing":false}}','next_program','outside'),
 ('AU-QLD','{}','progress','review'),
 ('AU-QLD','{"facts":{"qld_route":4}}','progress','required'),
 ('GB-ENG','{}','withdrawal','review'),
 ('GB-ENG','{"facts":{"special_school":true}}','withdrawal','required'),
 ('US-NY','{"facts":{"grade":6}}','hours_6','required'),
 ('US-NY','{"facts":{"grade":7}}','hours_6','outside'),
 ('US-NY','{"facts":{"grade":7}}','hours_7','required'),
 ('US-TX','{}','agency','blocked')) x(profile,inputs,id,expected)
 loop
  rows:=evaluate_pack(rec.profile,1,'2027-02-01',rec.inputs::jsonb)->'items';
  if not exists(select from jsonb_array_elements(rows) i where i->>'id'=rec.id and i->>'status'=rec.expected)
  then raise exception 'Invalid rule %',rec.id;end if;
 end loop;
 begin
  perform public.authority_legislative_change(org,2,'clear');
  raise exception 'Anonymous mapping accepted';
 exception when insufficient_privilege then null;end;
end $$;
rollback;
