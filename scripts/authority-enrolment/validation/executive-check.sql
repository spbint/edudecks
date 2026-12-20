-- Unclaimed files in a disposable transaction. No authentication sessions or messages.
begin;
set local search_path=authority_enrolment_private,pg_catalog;
do $$
declare org uuid:=gen_random_uuid(); ids uuid[]; x uuid; d date:='2027-04-20'; r jsonb; source jsonb;
begin
 if executive_cell(4,12) is not null or executive_cell(9,12) is not null or executive_cell(0,3) is not null
 or executive_part(12,12,14) is not null or executive_cell(0,0) is distinct from 0 or executive_cell(5,10) is distinct from 5
 then raise exception 'Cell privacy';end if;
 source:='{"rows":[{"kind":"all","files":21},{"kind":"region","files":18,"label":"North"},{"kind":"region","files":3,"label":"Small region"},{"kind":"officer","label":"private email"}],"trend":[]}';
 r:=executive_register(source);
 if r->'regions' is distinct from 'null'::jsonb or r::text like '%private email%' then raise exception 'Breakdown disclosure';end if;
 r:=executive_register('{"rows":[{"kind":"all","files":23},{"kind":"region","files":10,"late":2},{"kind":"region","files":13,"late":6}],"trend":[]}');
 if r#>>'{regions,1,late}' is not null or r#>>'{regions,0,late}' is not null then raise exception 'Subtraction';end if;
 insert into organisations(id,name) values(org,'Local executive check');
 select array_agg(gen_random_uuid()) into ids from generate_series(1,20);
 insert into enrolments(id,authority_id,learner_label,guardian_email,created_by,request_id,invite_digest,expires_at)
 select k,org,'Private learner','local@example.invalid',gen_random_uuid(),gen_random_uuid(),sha256(uuid_send(k)),now()+interval '1 day'
 from unnest(ids) k;
 for i in 1..10 loop
  x:=ids[i];
  insert into registration_events(enrolment_id,seq,action,actor,capacity,occurred,message,valid_until,authority_name,learner)
   values(x,1,'approve',gen_random_uuid(),'registrar',d-100,'private',d+case when i<=5 then 30 else 31 end,'Local','Private');
  insert into registration_events(enrolment_id,seq,action,actor,capacity,occurred,message,authority_name,learner)
   values(x,2,'intervene',gen_random_uuid(),'officer',d-60,'private','Local','Private'),
    (x,3,'resolve',gen_random_uuid(),'officer',d-case when i<=5 then 30 else 29 end,'private','Local','Private');
  insert into support_events(enrolment_id,seq,actor,capacity,stage,reason,follow_up,snapshot,recorded_at)
   values(x,1,gen_random_uuid(),'officer','support','Private support',d+10,'{}',d-40);
  if i<=5 then
   insert into support_events(enrolment_id,seq,actor,capacity,stage,reason,snapshot,recorded_at)
    values(x,2,gen_random_uuid(),'officer','resolve','Private resolution','{}',d-10);
  end if;
  insert into review_events(enrolment_id,revision,actor,actor_kind,action,data,occurred_at,request_key)
   values(x,1,gen_random_uuid(),'officer','record',jsonb_build_object('finding',case when i<=5 then 'sufficient' else 'visit' end),d-2,gen_random_uuid());
 end loop;
 r:=executive_activity(org,ids,d);
 if r#>>'{forecast,0,work}' is distinct from '10' or r#>>'{forecast,0,expiring}' is distinct from '5'
 or r#>>'{forecast,1,expiring}' is distinct from '5' or r#>>'{support,resolved}' is distinct from '5'
 or r#>>'{support,formalResolved}' is distinct from '5' or r#>>'{quality,5,sufficient}' is distinct from '5' or r#>>'{quality,5,completed}' is distinct from '10'
 or r::text like '%Private%' or r::text like '%'||x::text||'%' then raise exception 'Incorrect summary %',r;end if;
 if has_function_privilege('anon','public.authority_executive(uuid,text)','execute')
 or has_table_privilege('authenticated','executive_exports','select')
 or has_function_privilege('authenticated','executive_activity(uuid,uuid[],date)','execute') then raise exception 'Direct access';end if;
 begin
  perform public.authority_executive(org);
  raise exception 'Unsigned read';
 exception when insufficient_privilege then null;end;
end $$;
rollback;
