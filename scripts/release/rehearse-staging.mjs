// Offline only. Emits a rollback rehearsal, never connects to any database.
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
const inputs=[
  "guard",
  "20260815072411_calendar_schema_baseline_reconciliation.sql",
  "20260901095639_complete_program_lesson_occurrences.sql",
  "20260908092403_add_on_deck_learning_queue.sql",
  "20260908094707_repair_on_deck_learning_queue_policies.sql",
  "20260910100000_add_calendar_pathway_context.sql",
  "20260912040441_custom_learning_on_deck.sql",
  "20260912041435_restrict_custom_learning_rpc.sql",
  "20260912100000_add_learner_help_requests.sql",
  "20260912054134_custom_learning_resources.sql",
  "20260915110046_adaptive_on_deck_priorities.sql",
  "20260919225702_add_community_reactions.sql",
  "20260907072856_free_v1_usage_guardrails.sql",
  "20260907090200_remove_free_family_learner_restriction.sql",
  "20260907101740_free_platform_abuse_protections.sql",
  "20260913090000_custom_learning_pdf_resources.sql",
  "20260913032028_family_resource_cupboard.sql",
  "20260913112513_make_reference_details_optional.sql",
  "20260913100000_allow_reserved_pdf_resource_upload_finalisation.sql",
  "20260913041441_align_resource_cupboard_free_quota.sql",
  "20260916094443_fix_evidence_attachment_reservation_ambiguity.sql",
  "20260917083005_finish_evidence_attachment_reservation_ambiguity.sql",
  "20260917083821_repair_family_authorization_helpers.sql",
  "20260917093919_fix_evidence_storage_upload_lifecycle.sql",
  "bridge",
  "20260917095615_contain_legacy_storage_owner_policies.sql",
  "20260918061041_fix_evidence_storage_trigger_auth_context.sql",
  "20260919060938_fix_evidence_media_usage_archive_alias.sql",
  "20260919043525_add_media_entitlement_foundation.sql",
  "20260921015837_add_family_media_manager_removal.sql",
  "20260919074445_stripe_one_time_billing_foundation.sql",
  "20260920052324_add_multi_currency_media_billing.sql",
  "20260918071831_recover_calendar_learning_into_on_deck.sql",
  "20260918231803_keep_whole_family_calendar_item_in_focus.sql",
  "20260921113000_classical_marketplace_cupboard.sql",
  "20260921123000_harden_classical_marketplace_cupboard_rpc.sql",
  "20260921122748_harden_classical_marketplace_cupboard_rpc.sql",
  "privileges",
  "20260815081154_apple_calendar_subscription_v1.sql",
  "restrict",
  "post"
];
const read=p=>readFileSync(new URL(p,import.meta.url),"utf8").replaceAll("\r\n","\n");
const sql=inputs.map(name=>{
 const path=name.endsWith(".sql")?"../../supabase/migrations/"+name:"./staging/"+name+".sql";
 return "-- "+name+"\n"+read(path).replace(/^(begin|commit);$/gmi,"");
}).join("\n\n")+"\n";
if(createHash("sha256").update(sql).digest("hex")!=="73cd1b5f9641b6dcb34087d219c483a77588b2f06c89b56f8f48554bb44e4811")throw Error("Re-review changed migration input");
const tests=[521,523,54].map(n=>read("../authority-enrolment/validation/phase"+n+"-staging.sql").replace(/^begin;|^rollback;/gm,"")).join("\n");
if(/^\s*(commit|rollback);/im.test(sql+tests)) throw Error("Unexpected transaction control");
process.stdout.write("begin;\n"+sql+read("./staging/evidence-links.sql")+read("./staging/marketplace-required.sql")+tests+"\nrollback;\n");
