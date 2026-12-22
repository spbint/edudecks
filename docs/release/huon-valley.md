# Huon Valley legislative rehearsal • 22 December 2026

**HOLD.** No approval, attestation, evidence substitution or permission change. Fictional staging only. [Previous review queue](legislative-review-workbook.md).

## What to review first

1. [Rule evidence register](huon-rules.csv) — filter pending for manual checks, changed for any outstanding historical source event, or health for retrieval failures. The 460 rule rows exclude 63 platform safeguards and the separate EXAMPLE pack. They include 31 policy rows. Each has a source route and locator. None has a ready attestation. The route is a monitoring reference, not necessarily the primary legal authority.
2. [Change history](huon-changes.csv) — review original saved samples before resolving any event. The latest reading alone cannot identify every outstanding change. Compare edition, version and run ID before making a decision.
3. Recheck the source text, commencement, exceptions and local scope for each applicable rule before attestation. Do not bulk-approve rows with no monitor issues. The authorised second registrar remains unappointed.

| Rule-level indicator | Count |
|---|---:|
| Failed primary route | 64 |
| Outstanding change on route | 35 |
| Manual reference | 54 |
| At least one of these indicators | 120 |
| None of these indicators | 340 |

These indicators overlap. They do not cover every source referenced elsewhere in a jurisdiction. A failed source without a directly mapped rule still requires investigation.

## Source comparisons

The 46 recorded changes on current editions involved seven sources. The comparisons use consecutive retained samples, which can skip observations with no saved body. Classification covers the stored text only. No automatic clearing is permitted.

- Tasmania temporarily gained two historical annotations in the header and reverted to the original sample. South Australia's print date changed. California reordered navigation links. New York City removed navigation links and restored them. These observations do not establish the status of New York State's regulation.
- Virginia omitted its footer three times. One 22 December sample at 02:28 UTC displayed an unrelated title mentioning the Medal of Valor. Its text from the §22.1-254.1 marker onward matched the preceding sample. Verify page identity before accepting any baseline. Four observations returned to the first sample and one changed the date.
- West Virginia's 13 HTML differences were load times. All 18 PDF changes have digest labels only. Obtain dated copies before comparing PDF text. Never infer PDF equivalence from HTML.

## Tasmania

The final two columns of the rule register propose narrower references for all 14 generic Act citations. They preserve the original locator. See the [Education Act 2016](https://www.legislation.tas.gov.au/view/whole/html/inforce/current/act-2016-051), especially ss 67–70, 75 and 85–88. The former 67–75 range omits the Year 10 transition and premises consent provisions. Review the actor for each information request. The Registrar, registration officer and Minister exercise different powers. Confirm applicable instructions separately before treating practical visit arrangements as binding. These proposals have not been applied to the live framework.

## Reproduction

Run the following read-only SQL files separately on staging. Refresh the exports before deciding any case.

- [Rule mapping](../../scripts/release/huon-rules.sql) selects only the verified, unsuspended Huon Valley fictional authority. Expect 460 distinct region and rule combinations. Stop and investigate if the authority or coverage differs.
- [Historical comparison](../../scripts/release/huon-changes.sql) uses the latest registered versions across staging. It includes historical changes irrespective of review status.
- [Preview regression](../../scripts/release/huon-preview.sql) passed 1,162 checks. Each of 523 rules ran with matching and unspecified inputs. All 55 date windows also ran without an anchor and a day late. Six local choices ran explicitly enabled. Ordinary date offsets come from the configured rules. The suite tests engine behaviour, not legal correctness of those offsets.
- [Boundary scenarios](../../scripts/release/huon-boundaries.sql) passed 15 additional checks for Tasmania, Western Australia, Connecticut, North Carolina and Louisiana. These cover both renewal endpoints, the December cut-off, phased commencement, conflicting facts, closure and missing year information.
- [Quarantine check](../../scripts/release/verify-quarantine.sql) separately verifies the two-authority staging baseline. These tests do not exercise a signed-in registrar session.
