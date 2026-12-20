-- Transactional ledger checks without identities, sessions or enrolments.
begin;
set local search_path=authority_enrolment_private,pg_catalog;
do $$
declare a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); maker uuid:=gen_random_uuid(); reviewer uuid:=gen_random_uuid();
 base jsonb; opts jsonb; proposed jsonb; delta jsonb; payload jsonb; k text;
begin
 insert into organisations(id,name) values(a,'Configuration A'),(b,'Configuration B');
 insert into legislative_events(authority_id,seq,actor,operation,jurisdiction)
  values(a,1,maker,'map','AU-VIC'),(b,1,reviewer,'map','AU-VIC');
 base:=config_baseline(a,'AU-VIC',1);
 opts:=base->'options';
 if base is null or not opts ? 'review_meeting' or opts ?| array['access','area','review']
  or config_baseline(a,'AU-TAS',1) is not null then raise exception 'Unexpected options';end if;
 proposed:=(base->'settings')||'{"review_meeting":true}'::jsonb;
 delta:=config_diff(opts,base->'settings',proposed,array['review_meeting']);
 if delta<>'{"review_meeting":{"before":false,"after":true}}' then raise exception 'Wrong preview';end if;
 foreach k in array array['review','area','access','unknown'] loop
  begin
   perform config_diff(opts,base->'settings',proposed||jsonb_build_object(k,false),array[k,'review_meeting']);
   raise exception 'Protected switch accepted';
  exception when invalid_parameter_value then null;end;
 end loop;
 begin
  perform config_diff(opts,base->'settings',proposed,array['staff.peer']);
  raise exception 'Scope exceeded';
 exception when insufficient_privilege then null;end;
 begin
  perform config_diff(opts,base->'settings',proposed||'{"review_meeting":"true"}'::jsonb,array['review_meeting']);
  raise exception 'Invalid setting';
 exception when invalid_parameter_value then null;end;
 payload:=jsonb_build_object('settings',proposed,'delta',delta);
 insert into config_events(authority_id,seq,mapping,profile,revision,actor,operation,reason,details)
 values(a,1,1,'AU-VIC',1,maker,'propose','Coordination exercise',payload);
 if config_baseline(a,'AU-VIC',1)<>base then raise exception 'Draft took effect';end if;
 begin
  insert into config_events(authority_id,seq,mapping,profile,revision,actor,operation,reason,details,proposal)
  values(a,2,1,'AU-VIC',1,maker,'approve','Self approval',payload,1);
  raise exception 'Self approval permitted';
 exception when insufficient_privilege then null;end;
 begin
  insert into config_events(authority_id,seq,mapping,profile,revision,actor,operation,reason,details,proposal)
  values(a,2,1,'AU-VIC',1,reviewer,'approve','Payload changed','{}',1);
  raise exception 'Modified proposal approved';
 exception when insufficient_privilege then null;end;
 insert into config_events(authority_id,seq,mapping,profile,revision,actor,operation,reason,details,proposal)
 values(a,2,1,'AU-VIC',1,reviewer,'approve','Independent review',payload,1);
 if config_baseline(a,'AU-VIC',1)->'settings' is distinct from proposed
 or config_baseline(b,'AU-VIC',1) is distinct from base then raise exception 'Configuration scope';end if;
 begin
  update config_events set reason='Rewritten';
  raise exception 'Mutable history';
 exception when sqlstate 'PT409' then null;end;
 insert into legislative_events(authority_id,seq,actor,operation,jurisdiction) values(a,2,maker,'map','AU-VIC');
 if config_baseline(a,'AU-VIC',1)->'settings' is distinct from base->'settings'
 then raise exception 'Stale mapping';end if;
 begin
  perform public.authority_configuration(a);
  raise exception 'Anonymous read';
 exception when insufficient_privilege then null;end;
end $$;
rollback;
