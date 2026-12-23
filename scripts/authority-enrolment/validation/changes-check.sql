begin;
set local search_path=authority_enrolment_private,pg_catalog;
do $$
declare org uuid:=gen_random_uuid(); d date:=(now() at time zone 'Australia/Hobart')::date; a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid();
begin
 insert into organisations(id,name) values(org,'Edition check');
 insert into change_events values(org,1,1,1,'AU-TAS',1,'renewal','propose',a,default,'{}','clause 1','Updated text','Proposal',d,d+7,0);
 if guidance_editions(org,1,'AU-TAS',1,d,d)<>'{}' then raise exception 'Unapproved';end if;
 insert into change_events values(org,2,1,1,'AU-TAS',1,'renewal','approve',b,default,'{}','clause 1','Updated text','Approved',d,d+7,0);
 if guidance_editions(org,1,'AU-TAS',1,d-1,d)<>'{}' or guidance_editions(org,1,'AU-TAS',1,d+6,d-1)<>'{}'
 or guidance_editions(org,1,'AU-TAS',1,d+7,d-1)#>>'{renewal,wording}' is distinct from 'Updated text'
 or guidance_editions(org,1,'AU-TAS',1,d,d)#>>'{renewal,version}' is distinct from '1'
 or guidance_editions(org,2,'AU-TAS',1,d,d)<>'{}' or guidance_editions(org,1,'AU-TAS',2,d,d)<>'{}'
 or guidance_editions(a,1,'AU-TAS',1,d,d)<>'{}' then raise exception 'Transition or scope';end if;
 insert into legislative_events(authority_id,seq,actor,operation,jurisdiction) values(org,1,a,'map','AU-TAS');
 insert into enrolments(id,authority_id,learner_label,guardian_email,created_by,request_id,invite_digest,expires_at)
 values(b,org,'Local','local@example.invalid',a,gen_random_uuid(),sha256(uuid_send(b)),now()+interval '1 day');
 if family_guidance(b,null)#>>'{variants,default,0,edition,wording}' is distinct from 'Updated text' then raise exception 'Family projection';end if;
 insert into registration_events(enrolment_id,seq,action,actor,capacity,message,valid_until,authority_name,learner)
 values(b,1,'approve',a,'registrar','Local',d+30,'Local','Local');
 insert into change_events values(org,3,1,1,'AU-TAS',1,'renewal','withdraw',b,default,'{}','clause 1','Updated text','Withdrawn',d,d+7,0);
 if guidance_editions(org,1,'AU-TAS',1,d,d)<>'{}' or has_function_privilege('anon','public.authority_changes(uuid,text,jsonb)','execute')
 or has_table_privilege('authenticated','change_events','select') then raise exception 'Withdrawal or permissions';end if;
 if not exists(select from decision_editions where enrolment_id=b and edition#>>'{guidance,renewal,version}'='1')
 then raise exception 'Lost historical edition';end if;
 begin delete from change_events;raise exception 'Mutable';exception when sqlstate 'PT409' then null;end;
 begin perform public.authority_changes(org,'list','{}');raise exception 'Unsigned';exception when insufficient_privilege then null;end;
end $$;
rollback;
