set local lock_timeout='2s';
do $pre$
begin
 if to_regclass('authority_enrolment_private.secondary_https_27') is null
    or not exists(select from supabase_migrations.schema_migrations where name='governance_scotland_secondary_28')
    or exists(select from pg_policies where schemaname='storage' and tablename='objects')
    or exists(select from storage.objects where bucket_id in ('evidence','learning-resources'))
    or exists(select from storage.buckets where id='learning-resources' or (id='evidence' and (public or file_size_limit is distinct from 10485760)))
    or exists(select from pg_class where relnamespace='public'::regnamespace and relname in ('billing_checkout_intents','billing_provider_events','calendar_feed_subscriptions','community_reactions','custom_learning_items','custom_learning_resources','evidence_attachment_upload_reservations','family_billing_accounts','family_entitlements','family_evidence_storage_usage','family_media_assets','family_resource_files','family_resource_storage_usage','family_resources','family_unresolved_legacy_media_assets','learner_help_requests','learning_queue_items','marketplace_resources','mylearna_guardrail_event_buckets','mylearna_mutation_rate_limit_buckets','mylearna_runtime_controls','resource_file_upload_reservations'))
 then raise exception 'Unexpected staging baseline'; end if;
end $pre$;