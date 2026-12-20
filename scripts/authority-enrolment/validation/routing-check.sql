-- Disposable cluster only. No accounts, sessions or delivery calls.
begin;
set local search_path=authority_enrolment_private,pg_catalog;
do $$
declare org uuid:=gen_random_uuid(); rec uuid:=gen_random_uuid(); other uuid:=gen_random_uuid();
begin
 insert into organisations(id,name) values(org,'Local routing check');
 insert into enrolments(id,authority_id,learner_label,guardian_email,created_by,request_id,invite_digest,expires_at)
 select k,org,'Routing','routing@example.invalid',gen_random_uuid(),gen_random_uuid(),sha256(uuid_send(k)),now()+interval '1 day'
 from unnest(array[rec,other]) k;
 insert into tas_intake(authority_id,enrolment_id,fictional) values(org,rec,true);
 if (select count(*) from general_enrolments where authority_id=org)<>1
 or not exists(select from tas_register where id=rec and state='invited' and decision is null and registered_at is null)
 then raise exception 'Invitation misclassified';end if;
 begin
  insert into registration_events(enrolment_id) values(rec);
  raise exception 'General application accepted';
 exception when insufficient_privilege then null;end;
 begin
  update tas_intake set enrolment_id=other where authority_id=org;
  raise exception 'Route moved';
 exception when sqlstate 'PT409' then null;end;
 update tas_intake set stopped_at=now() where authority_id=org;
 if exists(select from general_enrolments where id=rec)
 or not exists(select from tas_register where id=rec and state='closed')
 then raise exception 'Closed route lost';end if;
end $$;
rollback;
