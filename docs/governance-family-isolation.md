# Governance 2.3 — family and learner isolation

A guardian may type a response without connecting a portfolio. Authority staff cannot browse a family. Names, sign-in email and navigation context never authorise an import.

## Pilot setup

1. For a new fictional household use a different confirmed Auth identity and a new family. Create fresh enrolments. Never reassign old, mixed submissions or reuse the officer login.
2. A trusted operator independently verifies the enrolment, guardian identity, family membership and specific learner using the registration and household records. If uncertain, leave it unconnected. Only a privileged operator may record those four IDs in authority_enrolment_private.verified_pairings with a verification_ref pointing to the approval record. No client or officer grants. No automatic migration.
3. The guardian checks the proposed family and learner in the review, then confirms. Only then can an individual portfolio or calendar selection be shared. A guardian must check every page of uploaded PDFs and all free text. The service cannot establish authorship from arbitrary uploads.
4. For suspected contamination, restrict the affected claimed enrolment by inserting its ID and incident reference into authority_enrolment_private.review_holds. Preserve all originals. Refresh open sessions. Prior downloads and delivered emails cannot be recalled. Do not lift a hold or restore previous import functions as a routine rollback. Investigate access, attachments and exports separately.

## Regression checks with disposable data

Use two households with identical learner names and an additional sibling. Before verification, inspection returns no profile or households, create is rejected, and imports cannot establish a link. After verification, incorrect family or learner IDs must be rejected. Confirm the verified pair as guardian. Check a valid share and retry, then a sibling and a same-name foreign entry. Remove membership and require an empty learner list. Place a hold and check both workspaces, queues, historical review and file access as guardian and assigned officer. Verify original event and file counts remain unchanged.
