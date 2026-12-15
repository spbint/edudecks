-- Provision the SHA-256 digest of the server-only AUTHORITY_NOTIFICATION_SECRET
-- separately per environment. Without the verifier the worker fails closed.
create table authority_enrolment_private.notification_worker(
 singleton boolean primary key default true check(singleton),
 verifier bytea not null check(octet_length(verifier)=32)
);
alter table authority_enrolment_private.notification_worker enable row level security;
revoke all on authority_enrolment_private.notification_worker from public,anon,authenticated;

create function public.authority_review_mail_job(p_secret text,p_operation text,p_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if p_secret is null or length(p_secret)<>64 or not exists(
   select 1 from authority_enrolment_private.notification_worker
   where verifier=sha256(convert_to(p_secret,'UTF8'))
 ) then raise exception using errcode='42501',message='Worker unavailable.'; end if;
 if p_operation='dispatch' then
   return public.authority_review_dispatch(p_id);
 elsif p_operation='ack' and p_id is not null then
   perform public.authority_review_ack(p_id);
   return 'true'::jsonb;
 else raise exception using errcode='22023',message='Invalid operation.'; end if;
end $$;
revoke all on function public.authority_review_mail_job(text,text,uuid) from public,anon,authenticated;
grant execute on function public.authority_review_mail_job(text,text,uuid) to anon;
notify pgrst,'reload schema';
