-- Local transaction only. No accounts, sessions, notifications or live activations.
begin;
set local search_path=authority_enrolment_private,pg_catalog;
do $$
declare org uuid:=gen_random_uuid(); rec uuid:=gen_random_uuid(); other uuid:=gen_random_uuid(); d date:='2027-03-01';
 opt jsonb:='{"warning":14,"window":180,"occurrences":2,"capacity":30}'; f jsonb;
begin
 if not monitor_valid(opt) or monitor_valid(opt||'{"occurrences":1}') or monitor_valid(opt-'warning')
 or monitor_valid(opt||'{"capacity":"15"}') or monitor_valid(opt||'{"extra":true}') then raise exception 'Policy limits';end if;
 opt:=opt||'{"lead":30,"days":14,"grace":7}';
 if support_actions('refer','open',false)<>'{}' or not ('resolve'=any(support_actions('refer','open',true)))
 or 'resolve'=any(support_actions('none','open',false)) then raise exception 'Transitions';end if;
 insert into organisations(id,name) values(org,'Local monitoring');
 insert into enrolments(id,authority_id,learner_label,guardian_email,created_by,request_id,invite_digest,expires_at)
 select k,org,'Local','local@example.invalid',gen_random_uuid(),gen_random_uuid(),sha256(uuid_send(k)),now()+interval '1 day'
 from unnest(array[rec,other]) k;
 insert into legislative_events(authority_id,seq,actor,operation,jurisdiction) values(org,1,gen_random_uuid(),'map','AU-VIC');
 insert into registration_events(enrolment_id,seq,action,actor,capacity,occurred,message,deadline,valid_until,authority_name,learner)
 values(rec,1,'conditional',gen_random_uuid(),'registrar',d-30,'Private comment',d,d+30,'Local','Local');
 insert into review_events(enrolment_id,revision,actor,actor_kind,action,data,occurred_at,request_key)
 select rec,i,gen_random_uuid(),case when k='submit' then 'guardian' else 'officer' end,k,
  case when k='request' then jsonb_build_object('due',case when i=1 then d-20 else d-7 end) else '{}' end,
  d-25+i::int*4,gen_random_uuid() from unnest(array['request','submit','record','request']) with ordinality a(k,i);
 insert into pathway_events(enrolment_id,seq,request_no,authority_id,mapping,profile,revision,assignment,actor,capacity,action,reason,details)
 values(rec,1,1,org,1,'AU-VIC',1,0,gen_random_uuid(),'guardian','request','Local request','{}'),
 (rec,2,1,org,1,'AU-VIC',1,0,gen_random_uuid(),'registrar','approve','Private comment',jsonb_build_object('review',d+1,'until',d+4));
 f:=monitor_facts(rec,d,opt,1,'AU-VIC',1,d+1);
 if not (f->'signals' @> '[{"kind":"expiry","days":30},{"kind":"condition","days":0},{"kind":"evidence","priority":3},{"kind":"late_cycles","count":2},{"kind":"reassessment","days":0}]')
 or f::text like '%Private comment%' then raise exception 'Wrong deadlines %',f;end if;
 if monitor_facts(other,d,opt,1,'AU-VIC',1,d)->'signals'<>'[]' then raise exception 'Other learner';end if;
 insert into review_events(enrolment_id,revision,actor,actor_kind,action,data,occurred_at,request_key)
 values(rec,5,gen_random_uuid(),'guardian','submit','{}',d,gen_random_uuid());
 f:=monitor_facts(rec,d,opt,2,'AU-VIC',1,d);
 if f->'signals' @> '[{"kind":"evidence"}]' or f->'signals' @> '[{"kind":"reassessment"}]'
 or not f->'signals' @> '[{"kind":"assessment","owner":"officer"}]' then raise exception 'Stale deadlines %',f;end if;
 insert into support_events(enrolment_id,seq,actor,capacity,stage,reason,follow_up,snapshot)
 values(rec,1,gen_random_uuid(),'officer','refer','Local referral',d+5,'{}');
 if monitor_facts(rec,d,opt,1,'AU-VIC',1,d)->>'priority'<>'3' then raise exception 'Referral missing';end if;
 begin
  delete from support_events;
  raise exception 'Mutable ledger';
 exception when sqlstate 'PT409' then null;end;
 insert into support_events(enrolment_id,seq,actor,capacity,stage,reason,snapshot)
 values(rec,2,gen_random_uuid(),'registrar','resolve','Local resolution','{}');
 f:=monitor_facts(rec,d,opt,1,'AU-VIC',1,d);
 if f->'signals' @> '[{"kind":"plan"}]' or not f->'signals' @> '[{"kind":"condition"}]'
 then raise exception 'Closing support changed requirements';end if;
 begin
  insert into tas_routes(enrolment_id) values(rec);
  raise exception 'Routed support case';
 exception when sqlstate 'PT409' then null;end;
 if has_table_privilege('authenticated','support_events','select') or has_function_privilege('anon','public.authority_monitoring(uuid,text,uuid,jsonb)','execute')
 then raise exception 'Direct access';end if;
 begin
  perform public.authority_monitoring(org);
  raise exception 'Unsigned read';
 exception when insufficient_privilege then null;end;
end $$;
rollback;
