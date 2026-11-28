# Learning evidence migration review

Local main: a2aa4658879aa191356d26f8fcada3b74ad632f4. Production project: jgllsqixpfypunnstinl. Production catalog and migration ledger were inspected read-only.

Production is missing learning_evidence_attempts, learning_evidence_results, learning_evidence_result_reviews and learning_evidence_artifact_links. The four repository migration versions are absent from its ledger. The five prerequisite tables, is_family_member(uuid), extensions.digest and learners_family_id_id_key exist. Catalog metadata is captured in production-evidence-schema-metadata.json and production-evidence-constraints.json; it contains schema metadata only.

Smallest candidate for this clean starting state, in order:

1. 20261009102003_learning_evidence_persistence_v1.sql
2. 20261009150337_capture_learning_evidence_v1.sql

The subsequent 20261011005908_capture_learning_evidence_governed_writes_v1.sql and 20261011010802_capture_learning_evidence_governed_function_grants_v1.sql harden prior installations. Current versions of the first two already include the source-type column and check, service-role-only function execution, authenticated read-only access and immutable-identity trigger. Applying all four was also tested locally; later hardening adds an additional named source-type check and changes comments, so catalog definitions are not byte-identical. Do not infer unrelated pending migrations belong in this release. If operational policy requires recording the later migrations, review that choice and retest the exact full sequence.

The RPC checks family and learner, accepts only the supported five Number Operations results and uses pgcrypto digest; only service_role can invoke it. Authenticated members have RLS-governed select; anonymous users cannot select, and direct authenticated writes to canonical tables are denied. Existing capture evidence and evidence-entry learner links are prerequisites for the artifact association trigger. The first migration creates append-only protection and the results reviews table.

PGlite in-memory harness evidence-pglite.cjs reconstructs prerequisite columns, constraints, RLS policies, grants and membership functions from the catalog and uses fictional users and data. Both the two-migration and four-migration plans passed: evidence read before and after, family isolation for reads and changes, RPC save and idempotent retry, reload of five results and reviews, artifact association read, privilege denial, immutable history, cross-family RPC rejection and transactional DDL rollback. See evidence-pglite-minimal.log and evidence-pglite-result.log. These tests do not reproduce existing Production triggers, Supabase Auth/PostgREST, real deployed code or browser interaction. The compatibility test is limited to prerequisite evidence reads; it does not establish complete deployed-app compatibility.

The merged screen only reads canonical history. Maths Starting Point persistence and customer visibility are disabled; staff persistence also forbids Production. SQL alone does not enable end-to-end customer saves. A disposable Supabase/Auth stack and an approved test-only way to exercise save and screen flows are still required; do not bypass product guards in Production.

Focused Vitest run: 57 passed, 1 skipped and 1 failed. The failure is the capture migration contract expecting the exact grant string with LF line endings; the same assertion and expected/received text occur in feature-tests.log before this work. The actual local database test confirmed the grant and access behavior.

Production recovery requires a verified recoverable backup or restore point before any separately approved change. Stop writes if a rollback is needed; preserve/export evidence created after migration and determine references before removing anything. Transactional rollback was rehearsed only against fictional disposable data. Do not drop data-bearing production tables or shared prerequisites as an automatic rollback; restore through an independently reviewed procedure.
