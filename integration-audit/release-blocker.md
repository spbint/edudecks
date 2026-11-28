# Production verification blocker

Candidate: `a2aa4658879aa191356d26f8fcada3b74ad632f4`.

The Vercel alias for www.mylearna.com currently points to a READY production deployment of `2bee42639d185a2907e8f005cd07210035c6b3ee`. The public site returned HTTP 200.

The connected Supabase project's default `main` branch has no `public.learning_evidence_attempts`, `public.learning_evidence_results`, or `public.learning_evidence_artifact_links` tables. The connected `intelligence-staging` branch has all three. These were read-only catalog checks; no Supabase data or configuration was changed.

Vercel marks the production Supabase URL sensitive and the connector returned no readable value. As a separate read-only check, the public Production JavaScript bundles were examined in memory: one references the connected default project host, none references the staging host, and the Production source at `2bee4263` contains no hard-coded project host. This is strong evidence that Production uses the connected default project; no configuration values were printed.

The candidate's `CleanMyLearnaWorkspace` calls `listCanonicalLearningEvidenceHistory`, which queries `learning_evidence_results` for the signed-in family. Its catch handler treats a failed read as an empty result. If Production uses the connected default branch, this user-facing lookup will fail and silently show no canonical history. The separate maths starting-point release gate sets customer visibility and persistence to false; that gate does not guard the My Learna history read.

The project's migration ledger on the connected default branch does not list the four candidate migrations:

- `20261009102003_learning_evidence_persistence_v1.sql`
- `20261009150337_capture_learning_evidence_v1.sql`
- `20261011005908_capture_learning_evidence_governed_writes_v1.sql`
- `20261011010802_capture_learning_evidence_governed_function_grants_v1.sql`

These filenames identify the unverified schema change; they are not an approved production migration plan. This audit does not authorize applying migrations, and none were applied.

The candidate full test run has 44 failures; `failure-block-comparison.json` compares complete normalized failure blocks against the two recorded starting baselines. No block differs after normalizing line numbers, checkout path and test-run footer. `type-diagnostic-comparison.json` compares complete normalized TypeScript diagnostics, and `lint-diagnostic-comparison.json` compares lint messages and rules; neither found a candidate diagnostic outside both starting baselines.
