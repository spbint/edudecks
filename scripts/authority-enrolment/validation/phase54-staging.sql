-- Staging only. Synthetic IDs, no files, billing calls or external messages.
begin;
do $test$
declare
 u uuid:=gen_random_uuid(); f uuid:=gen_random_uuid(); l uuid:=gen_random_uuid(); e uuid; outsider uuid:=gen_random_uuid();
begin
 insert into auth.users(id) values(u),(outsider);
 insert into public.family_profiles(id,created_by_user_id,display_name) values(f,u,'Fictional release rehearsal');
 perform set_config('request.jwt.claim.sub',u::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
 insert into public.learners(id,family_id,first_name,created_by_user_id) values(l,f,'Example',u);
 set local role authenticated;
 if has_column_privilege('authenticated','public.calendar_feed_subscriptions','token_hash','select')
    or has_table_privilege('anon','public.calendar_feed_subscriptions','select')
    or has_table_privilege('authenticated','public.billing_provider_events','insert') then raise exception 'Unexpected client permissions'; end if;
 e:=public.mylearna_create_custom_learning_queue_item(f,l,'Release rehearsal');
 if not exists(select from public.learning_queue_items where id=e and learner_id=l and priority='flexible') then raise exception 'Queue save failed'; end if;
 update public.learning_queue_items set priority='must_do' where id=e;
 if not found then raise exception 'Queue edit failed'; end if;
 if public.mylearna_evidence_attachment_upload_reserved('unreserved') is true then raise exception 'Missing reservation'; end if;
 if public.mylearna_resource_file_upload_reserved('unreserved') is true then raise exception 'Missing resource reservation'; end if;
 perform set_config('request.jwt.claim.sub',outsider::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',outsider,'role','authenticated')::text,true);
 if exists(select from public.learning_queue_items where id=e) then raise exception 'Queue isolation failed';end if;
 if exists(select from public.custom_learning_items where family_id=f) then raise exception 'Activity isolation failed';end if;
 update public.learning_queue_items set priority='extra' where id=e;
 if found then raise exception 'Outsider edit';end if;
 reset role;
end $test$;
select 'owner queue, priority, missing reservations and outsider isolation passed' as checks;
rollback;
