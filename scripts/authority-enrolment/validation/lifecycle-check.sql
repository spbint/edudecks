-- Offline, unclaimed enrolment only. No auth users, delivery calls or sessions.
begin;
set local search_path=authority_enrolment_private,pg_catalog;
do $$
declare org uuid:=gen_random_uuid(); rec uuid:=gen_random_uuid(); h record;
begin
 insert into organisations(id,name) values(org,'Lifecycle check');
 insert into enrolments(id,authority_id,learner_label,guardian_email,created_by,request_id,invite_digest,expires_at)
 values(rec,org,'Local','local@example.invalid',gen_random_uuid(),gen_random_uuid(),sha256(uuid_send(rec)),now()+interval '1 day');
 insert into registration_events(enrolment_id,seq,action,actor,capacity,occurred,message,deadline,valid_until,authority_name,learner)
 select rec,i,k,gen_random_uuid(),'registrar',timestamptz '2028-02-01 00:00Z'+i*interval '24 hours','Local',
  case when i=1 then date '2028-02-16' end,case when i=1 then date '2028-02-29' end,'Local','Local'
 from unnest(array['conditional','suspend','resume','verify','close','reopen']) with ordinality a(k,i);
 for h in select * from (values ('2028-02-02','open',true),('2028-02-03','suspended',true),
   ('2028-02-04','open',true),('2028-02-05','open',false),('2028-02-06','closed',false),
   ('2028-03-01','open',false)) a(day,stage,waiting)
 loop
  if not exists(select from registration_state(rec,h.day::date) where phase=h.stage
    and check_due is not distinct from (case when h.waiting then date '2028-02-16' end))
  then raise exception 'Unexpected history on %',h.day;end if;
 end loop;
 if lifecycle_allowed('open','approve',true,true,false)
 or lifecycle_allowed('open','close',true,false,true)
 or lifecycle_allowed('closed','renew',true,false,false)
 or lifecycle_allowed('suspended','reopen',true,false,false)
 or not lifecycle_allowed('open','verify',true,true,false)
 or not lifecycle_allowed('closed','reopen',true,false,false)
 then raise exception 'Invalid transition';end if;
 begin
  update registration_events set message='Changed' where enrolment_id=rec;
  raise exception 'Changed a preserved event';
 exception when sqlstate 'PT409' then null;end;
end $$;
rollback;
