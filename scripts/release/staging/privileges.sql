revoke all on public.marketplace_resources from public,anon,authenticated;
grant select on public.marketplace_resources to authenticated;
revoke all on public.family_evidence_storage_usage, public.family_resource_storage_usage, public.family_resource_files from public,anon,authenticated;
grant select on public.family_evidence_storage_usage, public.family_resource_storage_usage, public.family_resource_files to authenticated;
revoke delete,truncate,references,trigger on public.learner_help_requests,public.custom_learning_items from authenticated;
revoke truncate,references,trigger on public.custom_learning_resources,public.learning_queue_items,public.family_resources from authenticated;
