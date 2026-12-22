# Legislative source review • 22 December 2026

**Hold release.** Keep all 63 jurisdictions in preview. Staging recorded zero provision attestations, regulatory reviews and release decisions at this check. The family schema check separately returned REVIEW REQUIRED.

Run [the read-only comparison](../../scripts/release/legislative-exceptions.sql) against staging. The latest version per jurisdiction and source gives 120 editions. Counting old versions would include 57 superseded entries. Of the 120, 98 were unchanged, 19 failed retrieval and three changed. All had observations. Unchanged means the monitor detected no change. It does not establish legal currency.

## Compare the three changes

The query matches the last successful fingerprint to its saved text when the preceding check omitted a duplicate sample. It compares the entire retained samples after removing one tightly scoped header or timing field. A missing comparison or a second text difference requires inspection. Tests substituting a missing previous sample and appending changed wording both sent the two HTML cases for inspection.

| Publisher | Saved samples on 22 December, UTC | Finding and action |
| --- | --- | --- |
| [Virginia §22.1-254.1](https://law.lis.virginia.gov/vacode/title22.1/chapter14/section22.1-254.1/) | 03:21 and 06:03, 7,515 characters each | Only the header date moved from 21 to 22 December. Ask the registrar to verify the edition before resolving the flag. |
| [West Virginia §18-8-1](https://code.wvlegislature.gov/18-8-1/) | 04:36 and 06:03, 28,548 characters each | Only the article loading time changed. Retain the original flag for review. |
| [West Virginia PDF](https://code.wvlegislature.gov/pdf/18-8-1/) | 04:35 and 06:03, 68 characters each | All 19 non-null samples held digest labels only. The current seven-page PDF opened separately. Obtain an archived prior copy and compare the statutory text before deciding. HTML agreement cannot clear this PDF. |

## Retrieval queue

The separate reader returned six pages. A reader can serve indexed content. Neither that result nor a secondary match clears a primary failure. Secondary results use the latest matching URL, version and jurisdiction, with independent observation times in the query. A dash means no matching secondary record.

| Edition | Primary result | Secondary | Separate reader |
| --- | --- | --- | --- |
| [AU-ACT-KB v2](https://www.act.gov.au/education-and-training/find-a-school-and-enrol/home-education-home-schooling) | HTTP 403 | — | Readable |
| [AU-NT-KB v2](https://service.nt.gov.au/services/education-training/apply-home-education) | HTTP 403 | — | Readable |
| [AU-NT-PROGRAM-KB v1](https://nt.gov.au/learning/primary-and-secondary-students/home-education) | HTTP 403 | — | Readable |
| [AU-SA-KB v2](https://www.education.sa.gov.au/students/curriculum-and-learning/home-education) | HTTP 403 | — | Readable |
| [AU-TAS-ASSURANCE-KB v1](https://oer.tas.gov.au/wp-content/uploads/2025/07/VD4228-Office-of-the-Education-Registrar_NEW-Registration_FINAL.pdf) | HTTP 403 | — | Unavailable |
| [GB-NIR-KB v2](https://www.eani.org.uk/parents/other-help-for-parents/educating-your-child-at-home) | HTTP 403 | — | Unavailable |
| [GB-SCT-CONTACT-KB v1](https://www.gov.scot/publications/home-education-guidance-2/pages/4/) | HTTP 202 | matched | Readable |
| [GB-SCT-KB v2](https://www.gov.scot/publications/home-education-guidance-2/pages/3/) | HTTP 202 | matched | Readable |
| [US-CA-KB v2](https://www.cde.ca.gov/SP/PS/schoolingathomefaq.asp) | Unlisted redirect host blocked | — | Unavailable |
| [US-CA-ROUTE-KB v1](https://www.cde.ca.gov/Sp/ps/affidavit.asp) | Unlisted redirect host blocked | — | Unavailable |
| [US-CT-ROUTE-KB v1](https://www.cga.ct.gov/2026/act/Pa/pdf/2026PA-00037-R00HB-05468-PA.PDF) | TLS connection failed | matched | Unavailable |
| [US-DE-KB v2](https://education.delaware.gov/families/k12/homeschools-and-private-schools/annual-reporting/) | HTTP 403 | — | Unavailable |
| [US-HI-FILING-KB v1](https://hawaiipublicschools.org/wp-content/uploads/FAQ-02-2026.pdf) | HTTP 404 | — | Unavailable |
| [US-MS-KB v2](https://mdek12.org/ocsa/home-school/) | HTTP 403 | — | Unavailable |
| [US-NY-9 v1](https://www.nysed.gov/nonpublic-schools/home-instruction) | TLS connection failed | different | Unavailable |
| [US-NY-QA-KB v1](https://www.nysed.gov/nonpublic-schools/home-instruction-questions-and-answers) | TLS connection failed | different | Unavailable |
| [US-WI-FILING-KB v1](https://dpi.wi.gov/sites/default/files/imce/parental-education-options/pdf/PI-1206_sample_form.pdf) | HTTP 404 | — | Unavailable |
| [US-WI-KB v2](https://dpi.wi.gov/sites/default/files/imce/parental-education-options/Home-Based/home-faq-2022-9.pdf) | HTTP 404 | — | Unavailable |
| [US-WI-STATUTE-KB v1](https://docs.legis.wisconsin.gov/statutes/statutes/118/165) | Request timed out | — | Unavailable |

## Evidence still needed

- Wisconsin — The [2026–27 DPI filing portal](https://sms.dpi.wi.gov/HomeSchoolParent/) opened and points to [the programme page](https://dpi.wi.gov/sms/home-based). The latter did not open separately. The indexed sample form is dated August 2010. Treat the portal as a filing lead only. Verify the statute, current filing evidence and FAQ independently.
- New York — Both secondary checks differed. Preserve each baseline and compare both guidance pages separately against archived copies. Obtain the authoritative current Title 8 supplement for §100.10.
- Alabama — Obtain the historical text and commencement evidence for 1940 Code Title 52 §300. Keep later recodification dates separate.

No source substitutions, baseline updates, review decisions or automatic exceptions are part of this check.
