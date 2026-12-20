-- Isolated engine tests. No identities, enrolment activation or message delivery.
begin;
set local search_path=authority_enrolment_private,pg_catalog;
do $$
declare h record; output jsonb; inputs jsonb; org uuid:=gen_random_uuid(); key text;
begin
 for h in select * from (values(106,'upcoming'),(105,'in_window'),(84,'in_window'),(83,'review')) a(offset_days,expected)
 loop
  inputs:=jsonb_build_object('facts',jsonb_build_object('continuing',true),'dates',jsonb_build_object('expiry','2028-02-29'));
  output:=evaluate_pack('AU-TAS',1,date '2028-02-29'-h.offset_days,inputs);
  if output#>>'{items,1,status}' is distinct from h.expected or output#>>'{items,1,opens}' is distinct from '2027-11-16'
   or output#>>'{items,1,due}' is distinct from '2027-12-07'
   or output is distinct from evaluate_pack('AU-TAS',1,date '2028-02-29'-h.offset_days,inputs)
  then raise exception 'Incorrect boundary %',h.offset_days;end if;
 end loop;
 if evaluate_pack('AU-TAS',1,date '2027-01-01','{}')#>>'{items,1,status}' is distinct from 'review'
 or evaluate_pack('AU-TAS',1,date '2027-01-01','{"facts":{"continuing":false}}')#>>'{items,1,status}' is distinct from 'outside'
 or evaluate_pack('AU-TAS',1,date '2027-01-01','{"facts":{"continuing":true}}')#>>'{items,1,missing,0}' is distinct from 'expiry'
 then raise exception 'Missing and negative facts conflated';end if;
 inputs:='{"facts":{"selected":true,"approved_exemption":false},"local":{"meeting":true},"dates":{"request":"2027-01-01"}}';
 output:=evaluate_pack('EXAMPLE',1,date '2027-01-02',inputs);
 if output#>>'{items,0,status}' is distinct from 'safeguard'
 or output#>>'{items,1,status}' is distinct from 'in_window'
 or jsonb_array_length(output#>'{items,1,choices}')<>2
 or output#>>'{items,2,status}' is distinct from 'local'
 or output#>>'{items,3,status}' is distinct from 'optional'
 or output#>>'{items,4,status}' is distinct from 'blocked'
 or evaluate_pack('EXAMPLE',1,date '2027-01-02',inputs-'local')#>>'{items,2,status}' is distinct from 'disabled'
 or evaluate_pack('EXAMPLE',1,date '2027-01-02',jsonb_set(inputs,'{facts,approved_exemption}','true'))#>>'{items,1,status}' is distinct from 'outside'
 then raise exception 'Mode mismatch';end if;
 foreach key in array array['bulk','journal','access','return','unknown'] loop
  begin
   perform evaluate_pack('EXAMPLE',1,date '2027-01-01',jsonb_build_object('local',jsonb_build_object(key,false)));
   raise exception 'Invalid switch accepted';
  exception when insufficient_privilege then null;end;
 end loop;
 begin
  perform evaluate_pack('EXAMPLE',1,date '2027-01-01','{"facts":{"selected":"false"}}');
  raise exception 'Invalid type accepted';
 exception when invalid_parameter_value then null;end;
 begin
  perform evaluate_pack('EXAMPLE',1,date '2027-01-01','{"facts":{"name":"private"}}');
  raise exception 'Unexpected inputs accepted';
 exception when invalid_parameter_value then null;end;
 begin
  insert into rule_packs select profile,2,jurisdiction,pathway,zone,valid_from,valid_until,source,source_url,rules from rule_packs where profile='EXAMPLE';
  raise exception 'Overlap accepted';
 exception when exclusion_violation then null;end;
 begin
  insert into rule_packs select 'BAD',2,jurisdiction,pathway,zone,valid_from,valid_until,source,source_url,rules||rules from rule_packs where profile='EXAMPLE';
  raise exception 'Duplicate rules accepted';
 exception when invalid_parameter_value then null;end;
 begin
  perform evaluate_pack('AU-TAS',1,date '2025-01-01','{}');
  raise exception 'Future revision accepted';
 exception when sqlstate 'PT409' then null;end;
 insert into rule_packs select profile,2,jurisdiction,pathway,zone,date '2029-01-01',date '2029-12-31',source,source_url,rules
 from rule_packs where profile='EXAMPLE';
 if evaluate_pack('EXAMPLE',2,date '2029-01-01','{}')->>'revision' is distinct from '2' then raise exception 'Version missing';end if;
 begin
  perform evaluate_pack('EXAMPLE',1,date '2029-01-01','{}');
  raise exception 'Expired revision accepted';
 exception when sqlstate 'PT409' then null;end;
 begin
  perform public.authority_rule_preview(org);
  raise exception 'Anonymous access accepted';
 exception when insufficient_privilege then null;end;
 insert into organisations(id,name) values(org,'Offline');
 insert into rule_snapshots(authority_id,actor,profile,revision,evaluated_on,inputs,result)
 values(org,gen_random_uuid(),'EXAMPLE',1,date '2027-01-02',inputs,output);
 begin
  update rule_snapshots set result='{}' where authority_id=org;
  raise exception 'Result overwritten';
 exception when sqlstate 'PT409' then null;end;
 if not exists(select from rule_snapshots where authority_id=org and result=output) then raise exception 'Result lost';end if;
end $$;
rollback;
