# Evidence workbench

Build from the repository root with Python 3.

```sh
python scripts/authority-enrolment/workbench/build.py scripts/authority-enrolment/workbench/snapshot25.json /tmp/workbench.html
node scripts/authority-enrolment/validation/workbench25.mjs /tmp/workbench.html
node scripts/authority-enrolment/validation/reliability25.mjs
```

Use the isolated validation dependencies already used by registrar-browser.mjs. The file is a point-in-time copy of public publication metadata for 22 December 2026, runs 194–199. It has no credentials, account access, embedded remote resources or approval path. Export drafts to keep them. Imports match the original URL, ID and edition. A draft is never an instruction to a monitor. Any future fetch path must validate its own allowlist and content.

The staging retry script requires the exact pre-change staging view and is already applied. The daily comparison is a separate read-only query for 22 and 23 December UTC. Check cron history and all six batches per cycle before relying on it. Missing cron history is inconclusive. Inspect retry outcomes and changes separately. Supplemental records stay outside the 118 original sources. The manual trial cannot establish sustained reliability.
