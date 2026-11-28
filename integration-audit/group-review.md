# Homeschool branch review

Candidate: a2aa4658879aa191356d26f8fcada3b74ad632f4

Counts compare branch tips with their merge base and the candidate tree. A pending row is not a conclusion that the branch is safe to omit.

## Intentionally deferred (31)

- `chore/homeschool-local-cleanup` (3768c718): Machine inventories and the ZIP recovery map remain local or on the cleanup branch.
- `feat/idea-to-learning` (64b4f4db): User retained the later My Ideas quarantine decision (389ae71e); the historical branch is preserved.
- `feature/my-ideas-unit-generator` (9890d503): User retained the later My Ideas quarantine decision (389ae71e); the historical branch is preserved.
- `qa/calendar-integrations-v1` (eec13106): User retained the later external-calendar removal (fc1cd24e).
- `release/calendar-v1` (922e792c): User retained the later external-calendar removal (fc1cd24e).
- `test/sean-desktop-commit-test` (651e9f20): The desktop test branch changes assessment save/provenance wording and practice hints; later learning-intelligence assessment behavior was preserved rather than replacing it with the older test variant.
- `origin/chore/homeschool-local-cleanup` (3768c718): Machine inventories and the ZIP recovery map remain local or on the cleanup branch.
- `origin/codex/apply-final-patch-for-pr-#25` (244cf616): These changes target the dormant legacy Programs workspace; 15fef957 removed Programs from the active product.
- `origin/codex/audit-and-refine-my-programs-for-production-readiness` (44be3002): These changes target the dormant legacy Programs workspace; 15fef957 removed Programs from the active product.
- `origin/codex/complete-final-patch-for-pr-#25` (ad1c7a0c): These changes target the dormant legacy Programs workspace; 15fef957 removed Programs from the active product.
- `origin/codex/consolidate-open-prs-for-my-programs` (c3594a6f): The edited FamilyProgramsWorkspace is no longer imported; 15fef957 removed Programs from the active product and /my-programs redirects to /my-calendar.
- `origin/codex/consolidate-overlapping-prs-for-cleanup` (47626847): The branch only adds an old PR cleanup notes file; it is retained on its branch.
- `origin/codex/enhance-curriculum-map-first-use-experience` (a954cdcb): The branch changes dormant Family or legacy workspace components with no current app import; current routes and behavior were preserved.
- `origin/codex/fix-pr-#25-to-restore-my-programs-polish` (27153c69): The edited FamilyProgramsWorkspace is no longer imported; 15fef957 removed Programs from the active product and /my-programs redirects to /my-calendar.
- `origin/codex/fix-pr-#25-to-restore-my-programs-polish-idhbox` (7065b8f2): The edited FamilyProgramsWorkspace is no longer imported; 15fef957 removed Programs from the active product and /my-programs redirects to /my-calendar.
- `origin/codex/polish-my-programs-ux-clarity-and-flow` (1f986d0f): The edited FamilyProgramsWorkspace is no longer imported; 15fef957 removed Programs from the active product and /my-programs redirects to /my-calendar.
- `origin/codex/polish-my-programs-ux-clarity-and-flow-q7rikf` (2973268a): The edited FamilyProgramsWorkspace is no longer imported; 15fef957 removed Programs from the active product and /my-programs redirects to /my-calendar.
- `origin/codex/refine-my-programs-ux-for-clarity` (c4918df0): The edited FamilyProgramsWorkspace is no longer imported; 15fef957 removed Programs from the active product and /my-programs redirects to /my-calendar.
- `origin/codex/tighten-my-day-copy-and-check-layout` (93aff4af): The branch changes dormant Family or legacy workspace components with no current app import; current routes and behavior were preserved.
- `origin/codex/update-encouraging-wording-for-progress-state` (8eaa1faf): The branch changes dormant Family or legacy workspace components with no current app import; current routes and behavior were preserved.
- `origin/codex/update-my-portfolio-empty-state-message` (830d6cc6): The branch changes dormant Family or legacy workspace components with no current app import; current routes and behavior were preserved.
- `origin/codex/update-wording-for-progress-messaging` (ab2e5396): The branch changes dormant Family or legacy workspace components with no current app import; current routes and behavior were preserved.
- `origin/codex/verify-my-plan-interaction-integrity` (ab571268): The branch changes dormant Family or legacy workspace components with no current app import; current routes and behavior were preserved.
- `origin/codex/verify-my-programs-interaction-integrity` (cb232474): The edited FamilyProgramsWorkspace is no longer imported; 15fef957 removed Programs from the active product and /my-programs redirects to /my-calendar.
- `origin/feat/assessment-anchor-routing-lab` (3eb629f3): The trusted Number Operations engine was ported from this lab by 1d1f4672 and evolved in the requested feature. Unported chance, fractions, measurement and placement-simulator lab routes remain experimental on their branch.
- `origin/feat/idea-to-learning` (64b4f4db): User retained the later My Ideas quarantine decision (389ae71e); the historical branch is preserved.
- `origin/feat/resource-factory-v1` (efedf7cb): User deferred public AI publishing and separate Stripe checkout.
- `origin/feature/my-ideas-unit-generator` (9890d503): User retained the later My Ideas quarantine decision (389ae71e); the historical branch is preserved.
- `origin/qa/calendar-integrations-v1` (eec13106): User retained the later external-calendar removal (fc1cd24e).
- `origin/release/calendar-v1` (922e792c): User retained the later external-calendar removal (fc1cd24e).
- `origin/test/sean-desktop-commit-test` (651e9f20): The desktop test branch changes assessment save/provenance wording and practice hints; later learning-intelligence assessment behavior was preserved rather than replacing it with the older test variant.

## Already present (94)

- `cleanup/quarantine-my-ideas` (389ae71e): The quarantine commit 389ae71e is an ancestor of main and the old My Ideas routes remain removed.
- `feat/assess-trusted-assets` (ca38cd95): The ref is an ancestor and every file changed by its tip commit matches current main.
- `feat/assessment-visual-truth-audit-v1` (8f853999): Every path changed from the merge base has the same blob at the candidate commit.
- `feat/capture-learning-evidence-v1` (f06bb8fd): The ref is an ancestor and every file changed by its tip commit matches current main.
- `feat/classical-catalogue-publishing-c1-2` (99ba9bb0): Current catalogue tests verify the release identities for Encounters 1–7. Five SQL byte-comparison tests still fail from the recorded Windows line-ending baseline.
- `feat/classical-curriculum-registry-c1` (aa0525f5): The current Classical curriculum registry and architecture tests pass; the registry was later extended in main.
- `feat/classical-pathways-booklet-preview` (8b876852): The ref is an ancestor and every file changed by its tip commit matches current main.
- `feat/family-evidence-review-v1` (082862b4): The ref is an ancestor and every file changed by its tip commit matches current main.
- `feat/founder-behaviour-intelligence-v3` (97aa226a): Founder V3 is active; its dashboard, account verification, population filters and loading tests pass (29 focused tests).
- `feat/founder-dashboard-v2` (057e8ed6): The ref is an ancestor and every file changed by its tip commit matches current main.
- `feat/homeschool-learning-intelligence-pivot-v1` (f07a148f): The ref is an ancestor and every file changed by its tip commit matches current main.
- `feat/learning-evidence-longitudinal-v1` (05036bca): The requested feature incorporates these histories and current readiness, learning-change, mathematics-profile, player-architecture and Phaser tests pass (37 focused tests); the full-suite baseline still has separate assessment failures.
- `feat/learning-evidence-persistence-v1` (ca5d919c): The ref is an ancestor and every file changed by its tip commit matches current main.
- `feat/learning-evidence-result-v1` (8667e9c6): The ref is an ancestor and every file changed by its tip commit matches current main.
- `feat/maths-learning-profile-v1` (0fa96e1f): The requested feature incorporates these histories and current readiness, learning-change, mathematics-profile, player-architecture and Phaser tests pass (37 focused tests); the full-suite baseline still has separate assessment failures.
- `feat/maths-parent-starting-point-v1` (d27332f6): The requested feature incorporates these histories and current readiness, learning-change, mathematics-profile, player-architecture and Phaser tests pass (37 focused tests); the full-suite baseline still has separate assessment failures.
- `feat/maths-starting-point-player-v1` (11128d36): The requested feature incorporates these histories and current readiness, learning-change, mathematics-profile, player-architecture and Phaser tests pass (37 focused tests); the full-suite baseline still has separate assessment failures.
- `feat/trusted-math-assets-remediation` (7a3c27ec): The requested feature incorporates these histories and current readiness, learning-change, mathematics-profile, player-architecture and Phaser tests pass (37 focused tests); the full-suite baseline still has separate assessment failures.
- `feature/guided-start-family-setup` (ac342754): Current shell imports Guided Start and the family setup route guard; the five focused setup/redirect test files pass (19 tests).
- `feature/guided-start-fresh-account-entry` (1516e77b): Current shell imports Guided Start and the family setup route guard; the five focused setup/redirect test files pass (19 tests).
- `feature/homeschool-answers-record-keeping` (fa41662b): The record-keeping resource and PDF route remain in the current app; both focused resource files pass (10 tests).
- `feature/quick-capture-mobile-save-bar` (c2e8d722): Current Quick Capture has a sticky mobile save action and defaults report inclusion to true; focused tests for both behaviors pass.
- `feature/quick-capture-visual-polish` (ebfbe8c3): Current photo-first capture and sharing-card behavior remain in the app; five focused visual/sharing tests pass.
- `fix/mylearna-coach-live-week-block-dismissal` (c307d9ac): Current Coach engine, persistence, refresh, visibility and integration tests pass within the 64-test focused run. The separate mobile companion guidance assertion is a recorded starting-baseline failure.
- `fix/mylearna-coach-post-setup-sequencing` (70c1a0ed): Current Coach engine, persistence, refresh, visibility and integration tests pass within the 64-test focused run. The separate mobile companion guidance assertion is a recorded starting-baseline failure.
- `fix/mylearna-coach-state-reconciliation-refresh` (da92b177): Current Coach engine, persistence, refresh, visibility and integration tests pass within the 64-test focused run. The separate mobile companion guidance assertion is a recorded starting-baseline failure.
- `fix/quick-capture-report-default` (fa7f5644): Current Quick Capture has a sticky mobile save action and defaults report inclusion to true; focused tests for both behaviors pass.
- `marketplace/shopify-headless-v1` (0771f7c4): The later cce5cb64 and dccb14f7 capture success handoffs are in main; the current quick-capture success tests pass (5 tests).
- `onboarding/unauthenticated-demo-v1` (ee817cd0): The unauthenticated demo remains routed and its eight focused tests pass; public registration copy was later changed by the launch pause.
- `qa-remediation-implementation` (989bb086): Both histories are integrated and current workspace/setup checks pass (26 tests); the old reports backend was subsequently retired and baseline failures remain documented.
- `qa-remediation-stage-2` (b55fc308): Both histories are integrated and current workspace/setup checks pass (26 tests); the old reports backend was subsequently retired and baseline failures remain documented.
- `origin` (2bee4263): The ref is an ancestor and every file changed by its tip commit matches current main.
- `origin/chore/pause-public-registrations` (c59a8a34): The ref is an ancestor and every file changed by its tip commit matches current main.
- `origin/chore/reopen-registrations-hide-pathways` (c59a8a34): The ref is an ancestor and every file changed by its tip commit matches current main.
- `origin/cleanup/quarantine-my-ideas` (389ae71e): The quarantine commit 389ae71e is an ancestor of main and the old My Ideas routes remain removed.
- `origin/codex/build-community-posting-and-reply-flow` (1577b039): Every path changed from the merge base has the same blob at the candidate commit.
- `origin/codex/consolidate-outputs-dropdown-fixes` (50d9e703): Current OutputsDropdown supports outside pointer dismissal, Escape, menu roles, and a high stacking layer; a focused dismissal test passes.
- `origin/codex/fix-outputs-dropdown-clipping-issue` (ac073dbb): Current OutputsDropdown supports outside pointer dismissal, Escape, menu roles, and a high stacking layer; a focused dismissal test passes.
- `origin/codex/fix-outputs-dropdown-visibility-clipping-issue` (50b2b9e0): Current OutputsDropdown supports outside pointer dismissal, Escape, menu roles, and a high stacking layer; a focused dismissal test passes.
- `origin/codex/fix-outputs-navigation-in-top-bar` (0e225c9c): Current OutputsDropdown supports outside pointer dismissal, Escape, menu roles, and a high stacking layer; a focused dismissal test passes.
- `origin/codex/fix-outputs-top-nav-dropdown-functionality` (565f3b04): Current OutputsDropdown supports outside pointer dismissal, Escape, menu roles, and a high stacking layer; a focused dismissal test passes.
- `origin/feat/assessment-visual-truth-audit-v1` (8f853999): Every path changed from the merge base has the same blob at the candidate commit.
- `origin/feat/capture-learning-evidence-v1` (f06bb8fd): The ref is an ancestor and every file changed by its tip commit matches current main.
- `origin/feat/classical-catalogue-publishing-c1-2` (99ba9bb0): Current catalogue tests verify the release identities for Encounters 1–7. Five SQL byte-comparison tests still fail from the recorded Windows line-ending baseline.
- `origin/feat/classical-curriculum-registry-c1` (aa0525f5): The current Classical curriculum registry and architecture tests pass; the registry was later extended in main.
- `origin/feat/classical-encounter-2-live` (b9ed7bfb): Current catalogue tests verify the release identities for Encounters 1–7. Five SQL byte-comparison tests still fail from the recorded Windows line-ending baseline.
- `origin/feat/classical-encounter-2-release` (4c21585e): Current catalogue tests verify the release identities for Encounters 1–7. Five SQL byte-comparison tests still fail from the recorded Windows line-ending baseline.
- `origin/feat/classical-encounter-3-4-live` (89435de8): Current catalogue tests verify the release identities for Encounters 1–7. Five SQL byte-comparison tests still fail from the recorded Windows line-ending baseline.
- `origin/feat/classical-encounter-3-4-release` (4538dc3c): The ref is an ancestor and every file changed by its tip commit matches current main.
- `origin/feat/classical-encounter-5-live` (a2cfc673): Current catalogue tests verify the release identities for Encounters 1–7. Five SQL byte-comparison tests still fail from the recorded Windows line-ending baseline.
- `origin/feat/classical-encounter-5-release` (eff9abe8): The ref is an ancestor and every file changed by its tip commit matches current main.
- `origin/feat/classical-encounters-6-7-live` (bf691e2c): The ref is an ancestor and every file changed by its tip commit matches current main.
- `origin/feat/classical-encounters-6-7-stage` (05eced28): The ref is an ancestor and every file changed by its tip commit matches current main.
- `origin/feat/classical-marketplace-cupboard` (40b0a640): Commit d58b1e2b connects the cupboard; all three cupboard migration blobs match this branch and focused catalogue/cupboard tests pass (12 tests).
- `origin/feat/classical-pathways-booklet-preview` (8b876852): The ref is an ancestor and every file changed by its tip commit matches current main.
- `origin/feat/educational-intelligence-v1-foundation` (63184895): The ref is an ancestor and every file changed by its tip commit matches current main.
- `origin/feat/family-evidence-review-v1` (082862b4): The ref is an ancestor and every file changed by its tip commit matches current main.
- `origin/feat/founder-behaviour-intelligence-v3` (97aa226a): Founder V3 is active; its dashboard, account verification, population filters and loading tests pass (29 focused tests).
- `origin/feat/founder-dashboard-v2` (057e8ed6): The ref is an ancestor and every file changed by its tip commit matches current main.
- `origin/feat/founder-suspicious-account-filter` (6368e09a): Main includes the later Founder v3.2 and population changes f2ad2ef3 and 9015a545; current identity, filters, loading and funnel tests pass (29 tests).
- `origin/feat/founder-v32-decision-view` (238acb79): Main includes the later Founder v3.2 and population changes f2ad2ef3 and 9015a545; current identity, filters, loading and funnel tests pass (29 tests).
- `origin/feat/homeschool-learning-intelligence-pivot-v1` (f07a148f): The ref is an ancestor and every file changed by its tip commit matches current main.
- `origin/feat/learning-evidence-longitudinal-v1` (05036bca): The requested feature incorporates these histories and current readiness, learning-change, mathematics-profile, player-architecture and Phaser tests pass (37 focused tests); the full-suite baseline still has separate assessment failures.
- `origin/feat/learning-evidence-persistence-v1` (ca5d919c): The ref is an ancestor and every file changed by its tip commit matches current main.
- `origin/feat/learning-evidence-result-v1` (8667e9c6): The ref is an ancestor and every file changed by its tip commit matches current main.
- `origin/feat/maths-learning-profile-v1` (0fa96e1f): The requested feature incorporates these histories and current readiness, learning-change, mathematics-profile, player-architecture and Phaser tests pass (37 focused tests); the full-suite baseline still has separate assessment failures.
- `origin/feat/maths-parent-starting-point-v1` (d27332f6): The requested feature incorporates these histories and current readiness, learning-change, mathematics-profile, player-architecture and Phaser tests pass (37 focused tests); the full-suite baseline still has separate assessment failures.
- `origin/feat/maths-starting-point-player-v1` (7a3c27ec): The requested feature incorporates these histories and current readiness, learning-change, mathematics-profile, player-architecture and Phaser tests pass (37 focused tests); the full-suite baseline still has separate assessment failures.
- `origin/feat/mylearna-classical-encounter-1` (a3662189): The generic booklet route serves the Encounter 1 key, replacing the old specific route; the current Classical resource and delivery tests pass (13 tests).
- `origin/feature/guided-start-family-setup` (ac342754): Current shell imports Guided Start and the family setup route guard; the five focused setup/redirect test files pass (19 tests).
- `origin/feature/guided-start-fresh-account-entry` (1516e77b): Current shell imports Guided Start and the family setup route guard; the five focused setup/redirect test files pass (19 tests).
- `origin/feature/homeschool-answers-record-keeping` (fa41662b): The record-keeping resource and PDF route remain in the current app; both focused resource files pass (10 tests).
- `origin/feature/library-community-intelligence` (9c54e77a): Their common tip unified the authenticated workspace bootstrap; current workspace compatibility checks pass, while the old Community routes were subsequently retired.
- `origin/feature/mylearna-coach-v1` (9a0edf61): Current Coach engine, persistence, refresh, visibility and integration tests pass within the 64-test focused run. The separate mobile companion guidance assertion is a recorded starting-baseline failure.
- `origin/feature/quick-capture-mobile-save-bar` (c2e8d722): Current Quick Capture has a sticky mobile save action and defaults report inclusion to true; focused tests for both behaviors pass.
- `origin/feature/quick-capture-sharing` (58889862): Current photo-first capture and sharing-card behavior remain in the app; five focused visual/sharing tests pass.
- `origin/feature/quick-capture-visual-polish` (ebfbe8c3): Current photo-first capture and sharing-card behavior remain in the app; five focused visual/sharing tests pass.
- `origin/feature/recommendation-resource-engine` (9c54e77a): Their common tip unified the authenticated workspace bootstrap; current workspace compatibility checks pass, while the old Community routes were subsequently retired.
- `origin/fix/founder-account-filter-person-identity` (07a1186f): Main includes the later Founder v3.2 and population changes f2ad2ef3 and 9015a545; current identity, filters, loading and funnel tests pass (29 tests).
- `origin/fix/founder-simple-auth` (ba1cc576): The ref is an ancestor and every file changed by its tip commit matches current main.
- `origin/fix/founder-v32-loading-report-semantics` (6364ad86): Main includes the later Founder v3.2 and population changes f2ad2ef3 and 9015a545; current identity, filters, loading and funnel tests pass (29 tests).
- `origin/fix/mylearna-coach-live-week-block-dismissal` (c307d9ac): Current Coach engine, persistence, refresh, visibility and integration tests pass within the 64-test focused run. The separate mobile companion guidance assertion is a recorded starting-baseline failure.
- `origin/fix/mylearna-coach-post-setup-sequencing` (70c1a0ed): Current Coach engine, persistence, refresh, visibility and integration tests pass within the 64-test focused run. The separate mobile companion guidance assertion is a recorded starting-baseline failure.
- `origin/fix/mylearna-coach-state-reconciliation-refresh` (da92b177): Current Coach engine, persistence, refresh, visibility and integration tests pass within the 64-test focused run. The separate mobile companion guidance assertion is a recorded starting-baseline failure.
- `origin/fix/quick-capture-report-default` (fa7f5644): Current Quick Capture has a sticky mobile save action and defaults report inclusion to true; focused tests for both behaviors pass.
- `origin/fix/remove-profile-recent-reports` (43bd5f72): The current family profile contains neither the removed recent-reports section nor the obsolete CurriculumSummary import.
- `origin/fix/settings-curriculum-controls-and-my-family-label` (c1f77715): Current family settings include FrameworkSelector and default family_display_name to My family; compatibility tests pass.
- `origin/founder-current-account-verification` (cdc92362): The ref is an ancestor and every file changed by its tip commit matches current main.
- `origin/founder-disposable-default-exclusion` (d7980497): Main includes the later Founder v3.2 and population changes f2ad2ef3 and 9015a545; current identity, filters, loading and funnel tests pass (29 tests).
- `origin/marketplace/shopify-headless-v1` (ee817cd0): The later cce5cb64 and dccb14f7 capture success handoffs are in main; the current quick-capture success tests pass (5 tests).
- `origin/onboarding/unauthenticated-demo-v1` (ee817cd0): The unauthenticated demo remains routed and its eight focused tests pass; public registration copy was later changed by the launch pause.
- `origin/qa-remediation-implementation` (989bb086): Both histories are integrated and current workspace/setup checks pass (26 tests); the old reports backend was subsequently retired and baseline failures remain documented.
- `origin/qa-remediation-stage-2` (b55fc308): Both histories are integrated and current workspace/setup checks pass (26 tests); the old reports backend was subsequently retired and baseline failures remain documented.
- `origin/security/contain-public-data-exposure-20260915` (a3e4e42c): Every path changed from the merge base has the same blob at the candidate commit.

## Superseded (34)

- `codex/build-community-category-and-thread-ui` (8568a59f): Later Community removal 6d6fec64 removed the affected forum routes.
- `feature/global-quick-capture-header` (a5a44f63): The older floating/header action was replaced by the current desktop Quick Capture navigation and mobile primary Capture action. One older companion-navigation source assertion remains a recorded baseline failure.
- `feature/mylearna-coach-v1` (d378aed7): This local ref advanced to d378aed7, whose tip changed calendar materialization; the later 15fef957 commit removed Programs materialization from the active product.
- `feature/mylearna-marketplace` (fac3745e): These earlier Marketplace foundations were replaced by later e10acaeb/e40c392a work. Current Shopify query and cart mutations match the later physical branch, and 42 current Marketplace fixture tests pass.
- `feature/mylearna-marketplace-reactivated` (e10acaeb): These earlier Marketplace foundations were replaced by later e10acaeb/e40c392a work. Current Shopify query and cart mutations match the later physical branch, and 42 current Marketplace fixture tests pass.
- `feature/quick-capture-sharing` (d378aed7): The local ref advanced to d378aed7 for calendar materialization, which was later changed by the Programs retirement in 15fef957; the remote sharing ref is reviewed separately.
- `marketing/homeschool-brings-it-together-v1` (542aa034): The older family-space CTA predates the later public-registration pause and learning-intelligence homepage; current product visibility checks pass.
- `release/homeschool-1-editability-handoffs` (94dee651): The launch flows were later revised by the Programs retirement, registration pause, and learning-intelligence pivot. Current setup checks pass, while older public-launch assertions remain baseline failures.
- `release/homeschool-1-final-onboarding-polish` (43204630): The launch flows were later revised by the Programs retirement, registration pause, and learning-intelligence pivot. Current setup checks pass, while older public-launch assertions remain baseline failures.
- `release/homeschool-launch-acceptance` (76ed7a8f): The launch flows were later revised by the Programs retirement, registration pause, and learning-intelligence pivot. Current setup checks pass, while older public-launch assertions remain baseline failures.
- `origin/codex/build-community-category-and-thread-ui` (8568a59f): Later Community removal 6d6fec64 removed the affected forum routes.
- `origin/codex/check-and-update-public-landing-page-layout` (868f37f0): The 2026-04 landing-page copy was replaced by the later learning-intelligence homepage in 8e63c5e3; current product visibility tests pass.
- `origin/codex/conduct-navigation-and-home-coherence-audit` (a9725322): The older navigation involved retired Programs/Community behavior and an overflow-clipped menu; current navigation uses visible overflow with the later output-menu behavior.
- `origin/codex/fix-blank-panel-states-on-my-reports` (4d756111): The old FamilyReportsWorkspace is no longer imported; reports/page.tsx redirects and 390cf55e retired the legacy reports backend.
- `origin/codex/fix-community-create-conversation-flow` (9720176f): Later Community removal 6d6fec64 removed the affected forum routes.
- `origin/codex/fix-start-conversation-failure-messaging` (86e58cdc): Later Community removal 6d6fec64 removed the affected forum routes.
- `origin/codex/investigate-rls-insert-failure-in-community` (ebc6e6d7): Old forum diagnostics targeted the retired Community routes; current Supabase client requires explicit public environment settings without a bundled fallback, and auth/workspace tests pass (8 tests).
- `origin/codex/perform-final-polish-sweep-on-mylearna` (e9bb10ca): Community routes were removed, the old MyDayWorkspace is not imported, and later learning-intelligence homepage copy supersedes the 2026-04 landing copy.
- `origin/codex/polish-community-ux-for-clarity` (196b80bf): Later Community removal 6d6fec64 removed the affected forum routes.
- `origin/codex/refactor-familytopnavshell-component` (a5fce35a): The older navigation involved retired Programs/Community behavior and an overflow-clipped menu; current navigation uses visible overflow with the later output-menu behavior.
- `origin/codex/update-login-page-branding-to-mylearna` (857c0447): Current EmailAuthPage already uses MyLearna branding and the newer secure-email flow; auth-mode and product visibility tests pass.
- `origin/codex/update-public-landing-page-content-and-layout` (0245adae): The 2026-04 landing-page copy was replaced by the later learning-intelligence homepage in 8e63c5e3; current product visibility tests pass.
- `origin/codex/verify-supabase-environment-alignment` (bb4cab8a): Old forum diagnostics targeted the retired Community routes; current Supabase client requires explicit public environment settings without a bundled fallback, and auth/workspace tests pass (8 tests).
- `origin/codex/verify-supabase-environment-alignment-for-community` (4dc86756): Old forum diagnostics targeted the retired Community routes; current Supabase client requires explicit public environment settings without a bundled fallback, and auth/workspace tests pass (8 tests).
- `origin/feat/founder-analytics-v1` (9491100e): The older Founder behavior UI is replaced by the later Founder V3 dashboard; current Founder V3 tests pass.
- `origin/feature/global-quick-capture-header` (a5a44f63): The older floating/header action was replaced by the current desktop Quick Capture navigation and mobile primary Capture action. One older companion-navigation source assertion remains a recorded baseline failure.
- `origin/feature/mylearna-marketplace` (fac3745e): These earlier Marketplace foundations were replaced by later e10acaeb/e40c392a work. Current Shopify query and cart mutations match the later physical branch, and 42 current Marketplace fixture tests pass.
- `origin/feature/mylearna-marketplace-reactivated` (970da149): These earlier Marketplace foundations were replaced by later e10acaeb/e40c392a work. Current Shopify query and cart mutations match the later physical branch, and 42 current Marketplace fixture tests pass.
- `origin/marketing/homeschool-brings-it-together-v1` (542aa034): The older family-space CTA predates the later public-registration pause and learning-intelligence homepage; current product visibility checks pass.
- `origin/release/homeschool-1-editability-handoffs` (94dee651): The launch flows were later revised by the Programs retirement, registration pause, and learning-intelligence pivot. Current setup checks pass, while older public-launch assertions remain baseline failures.
- `origin/release/homeschool-1-final-onboarding-polish` (43204630): The launch flows were later revised by the Programs retirement, registration pause, and learning-intelligence pivot. Current setup checks pass, while older public-launch assertions remain baseline failures.
- `origin/release/homeschool-launch-acceptance` (76ed7a8f): The launch flows were later revised by the Programs retirement, registration pause, and learning-intelligence pivot. Current setup checks pass, while older public-launch assertions remain baseline failures.
- `origin/restore-2135439` (2135439c): The old reports output now redirects after 390cf55e retired the legacy backend, and FamilyPortfolioWorkspace has no current app import.
- `origin/restore-2135439-safe` (2135439c): The old reports output now redirects after 390cf55e retired the legacy backend, and FamilyPortfolioWorkspace has no current app import.

## Partly integrated; intentionally deferred (2)

- `marketplace-physical-launch` (59dc6571): Collection navigation restored; both inventory limit functions are identical and 42 cart/stock fixtures pass. The old description parser can discard unsupported HTML blocks; its rich formatting is deferred. The old Free label is not applied, preserving current price display.
- `origin/marketplace-physical-launch` (59dc6571): Collection navigation restored; both inventory limit functions are identical and 42 cart/stock fixtures pass. The old description parser can discard unsupported HTML blocks; its rich formatting is deferred. The old Free label is not applied, preserving current price display.

## Newly integrated (3)

- `origin/codex/verify-calendar-interactions-integrity` (6c7ffa46): Empty timetable cells add a slot for the selected day and time, with a focused interaction test. The old branches disabled saving an empty calendar; current save behavior is retained so an existing weekly schedule can be cleared.
- `origin/codex/verify-capture-interaction-integrity` (458fd438): Linked-plan loading errors now have their own message and clear on a successful retry; the focused interaction test passes.
- `origin/codex/verify-my-calendar-interaction-integrity` (fb090685): Empty timetable cells add a slot for the selected day and time, with a focused interaction test. The old branches disabled saving an empty calendar; current save behavior is retained so an existing weekly schedule can be cleared.

