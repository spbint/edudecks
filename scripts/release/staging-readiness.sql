-- Staging metadata only. A clean result still requires functional and policy review.
with expected(name) as (values
 ('calendar_feed_subscriptions'),
 ('marketplace_resources'),
 ('mylearna_runtime_controls'),
 ('mylearna_mutation_rate_limit_buckets'),
 ('mylearna_guardrail_event_buckets'),
 ('evidence_entry_learner_links'),
 ('family_evidence_storage_usage'),
 ('evidence_attachment_upload_reservations'),
 ('learning_queue_items'),
 ('custom_learning_items'),
 ('learner_help_requests'),
 ('custom_learning_resources'),
 ('family_resources'),
 ('family_resource_files'),
 ('family_resource_storage_usage'),
 ('resource_file_upload_reservations'),
 ('family_entitlements'),
 ('family_media_assets'),
 ('family_unresolved_legacy_media_assets'),
 ('community_reactions'),
 ('family_billing_accounts'),
 ('billing_checkout_intents'),
 ('billing_provider_events'),
 ('learning_evidence_artifact_links')
), missing as (
 select name from expected e where not exists (
 select 1 from pg_class c where c.relnamespace='public'::regnamespace
 and c.relkind in ('r','p') and c.relname=e.name)
), legacy as (
select
 (select count(*) from pg_class where relnamespace='public'::regnamespace and relkind='r' and not relrowsecurity) as without_rls,
 (select count(*) from pg_class where relnamespace='public'::regnamespace and relname in ('assessment_copies','assessment_event_classes','assessment_events','assessment_template_versions','assessment_templates','attribute_rules','attribute_state_history','attribute_state_points','attribute_states','class_teachers','class_term_targets','curriculum_codes_staging','evidence_attribute_contributions','evidence_attribute_impacts','evidence_attribute_links','evidence_impact_rules','ilp_goals','instrument_domain_map','intervention_attribute_snapshots','intervention_templates','organisations','portfolio_representative_samples','student_attribute_states','student_attribute_trend_points','student_domain_status','student_learning_tendencies','teacher_class_assignments') and (has_table_privilege('anon',oid,'select,insert,update,delete') or has_table_privilege('authenticated',oid,'select,insert,update,delete'))) as private_grants,
 (select count(*) from pg_class where relnamespace='public'::regnamespace and relname in ('attribute_curriculum_map','attribute_definitions','curriculum_codes','curriculum_framework_items','curriculum_frameworks','curriculum_skill_attribute_map','curriculum_skill_sets','curriculum_skills','development_domains','learning_area_framework_map','learning_tendencies','scale_levels','scales') and has_table_privilege('anon',oid,'select') and has_table_privilege('authenticated',oid,'select') and not has_table_privilege('authenticated',oid,'insert,update,delete') and not has_table_privilege('anon',oid,'insert,update,delete')) as readonly_catalogues,
 (select count(*) from pg_class where relnamespace='public'::regnamespace and relname in ('v_active_plans_by_class','v_assessment_points','v_assessment_runs','v_attribute_system_health','v_class_assessment_benchmarks','v_class_assessment_dashboard','v_class_assessment_form','v_class_assessment_gap_rollup','v_class_assessment_results','v_class_domain_coverage','v_class_domain_term_counts','v_class_interventions_dashboard','v_class_overview','v_class_overview_priority','v_class_roster_fm','v_class_roster_fm_named','v_evidence_domain','v_evidence_norm','v_intervention_deltas','v_leadership_heatmap','v_leadership_mtss','v_leadership_workload','v_student_assessment_heatmap','v_student_assessment_latest','v_student_assessment_state','v_student_assessment_trend','v_student_assessment_trend_points','v_student_attribute_form_last5','v_student_attribute_risk','v_student_attribute_snapshot','v_student_attribute_snapshot_v1','v_student_domain_evidence_counts','v_student_profile_overview','v_student_profile_overview_fm','v_suggested_interventions','v_teacher_class_home','v_teacher_class_task_counts','v_teacher_task_actions_deduped','v_teacher_task_inbox_v2','v_teacher_task_inbox_v3','v_teacher_tasks','v_teacher_tasks_class') and (has_table_privilege('anon',oid,'select') or has_table_privilege('authenticated',oid,'select'))) as legacy_view_grants,
 (select count(*) from pg_proc where pronamespace='public'::regnamespace and has_function_privilege('anon',oid,'execute')) as anonymous_functions,
 (select count(*) from pg_class where relnamespace='public'::regnamespace and relname in ('assessment_copies','assessment_event_classes','assessment_events','assessment_template_versions','assessment_templates','attribute_curriculum_map','attribute_definitions','attribute_rules','attribute_state_history','attribute_state_points','attribute_states','class_teachers','class_term_targets','curriculum_codes','curriculum_codes_staging','curriculum_framework_items','curriculum_frameworks','curriculum_skill_attribute_map','curriculum_skill_sets','curriculum_skills','development_domains','evidence_attribute_contributions','evidence_attribute_impacts','evidence_attribute_links','evidence_impact_rules','ilp_goals','instrument_domain_map','intervention_attribute_snapshots','intervention_templates','learning_area_framework_map','learning_tendencies','organisations','portfolio_representative_samples','scale_levels','scales','student_attribute_states','student_attribute_trend_points','student_domain_status','student_learning_tendencies','teacher_class_assignments') and has_table_privilege('service_role',oid,'select')) as service_access
), additional as (
select count(*) filter(where has_table_privilege('anon',oid,'select,insert,update,delete')) anon_grants,count(*) filter(where has_table_privilege('authenticated',oid,'select')) signed_read,count(*) filter(where has_table_privilege('service_role',oid,'select')) as service,count(*) filter(where has_table_privilege('authenticated',oid,'select') and relname not in ('assessments','assessment_instruments','class_assessment_instruments','leadership_targets')) as unexpected from pg_class where relnamespace='public'::regnamespace and relname in ('intervention_evidence_links','intervention_reviews','intervention_students','interventions','student_notes','teacher_notes','assessments','assessment_instruments','class_assessment_instruments','leadership_targets','beta_interest','mv_latest_attribute_ratings')
), protection as (
 select (select count(*) from pg_policies where schemaname='storage' and tablename='objects') storage_total,
 (select count(*) from pg_policies where schemaname='storage' and tablename='objects'
 and roles='{authenticated}' and (policyname,cmd) in (
 ('mylearna evidence storage delete own','DELETE'),
 ('mylearna evidence storage insert own','INSERT'),
 ('mylearna evidence storage select own','SELECT'),
 ('mylearna evidence storage update own','UPDATE'),
 ('mylearna learning resources insert reserved','INSERT'),
 ('mylearna learning resources select family','SELECT'),
 ('mylearna learning resources update reserved','UPDATE'))) storage_expected,
 (select count(*) from pg_proc where pronamespace='public'::regnamespace
 and (proname like 'mylearna%' or proname='clean_set_calendar_item_completion')
 and has_function_privilege('anon',oid,'execute')) anonymous_learning_functions,
 (select count(*) from pg_class where relnamespace='public'::regnamespace and relname in (select name from expected)
 and has_table_privilege('anon',oid,'select,insert,update,delete,truncate')) anonymous_learning_tables,
 (select count(*) from pg_class where relnamespace='public'::regnamespace and relname in (select name from expected)
 and has_table_privilege('authenticated',oid,'truncate,references,trigger')) privileged_learning_tables,
 coalesce(has_column_privilege('authenticated',to_regclass('public.calendar_feed_subscriptions'),'token_hash','select'),true) feed_hash_readable
)
select case when storage_total<>7 or storage_expected<>7 or anonymous_learning_functions<>0
 or anonymous_learning_tables<>0 or privileged_learning_tables<>0 or feed_hash_readable or exists(select from missing) or without_rls<>0 or private_grants<>0
 or readonly_catalogues<>13 or legacy_view_grants<>0 or service_access<>40
 or anonymous_functions>2 or anon_grants<>0 or signed_read<>4 or service<>12 or unexpected<>0
 then 'HOLD' else 'REVIEW REQUIRED' end as disposition,
 (select array_agg(name order by name) from missing) missing_tables,
 legacy.*,additional.*,protection.* from legacy cross join additional cross join protection;
