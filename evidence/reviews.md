# Reviews

Record each review's date, reviewer or review method, scope, findings, fixes, and follow-up verification. Link to the reviewed files or pull request and the relevant [testing entry](testing.md).

No code reviews have been performed. Runtime implementation is pending.

## 2026-12-25 · Documentation self-review

- Scope — Compared the README, contributor guide, architecture, decision records, roadmap, and demo plan against the setup brief.
- Findings — The documents consistently describe a planned MVP, the deferred BullMQ decision, rollback against preserved state, and Qdrant and embeddings as future extensions. Milestone 0 remains open for problem validation. No contradictory implementation claims were found.
- Fixes — None required by this review.
- Follow-up verification — The [documentation checks](testing.md) covered the file set, links, milestone fields, and ledger schema.

## 2026-12-25 · Milestone 0 acceptance review

- Method — Compared the [brief](../docs/problem-validation.md) with the original incident accounts, README example, and Milestone 0 and 1 criteria.
- Findings — Logto establishes the old-reader failure during a shared schema transition. The proposed fixture specifies the v2 write, same-record v1 read, and observable mismatch. Cloudflare supports checking response values. The two same-version controls and a specific missing-field error distinguish the target failure from an unrelated outage.
- Follow-up — The [documentation checks](testing.md) passed after a verifier correction. Milestone 0 meets its criteria. The earlier open status records the initial setup review. Runtime verification belongs to Milestone 1.

## 2026-12-25 · Milestone 1 fixture self-review

- Compared the [test](../tests/customers.test.ts) to the five operations in the [brief](../docs/problem-validation.md). The final read reuses the second write's ID and requires the precise missing-field response. A generic error cannot satisfy it.
- Reviewed lifecycle ownership. The native process uses a temporary directory and the Compose path targets a unique project. The two native runs passed. Compose lifecycle verification remains open. [Testing log](testing.md)

## 2026-12-25 · Milestone 2 self-review

Checked the five-step scenario against the reproduction brief and verified the exact observed error separately from the expected compatibility contract. Corrected the ineffective MongoDB timeout option. Both modes passed after the change. [Verification](testing.md)

## 2026-12-25 - Scenario and CLI review

Reviewed fixture isolation, worker failure classification and report contents. Restricted the expected job rejection to MISSING_JOB_FIELD so unrelated worker failures surface as execution errors. Checked exact stored shapes and old-reader responses. Reviewed the demo output for synthetic data only. All 22 checks passed in the clean Docker suite. Hosted artifact behavior remains unverified. [Test log](testing.md)

## 2026-12-25 - External scenarios

The dashboard previously assumed every observation had an HTTP status. Verified separate rendering for rollback readiness and Redis mismatches using a DOM stub. Reviewed the recorded output for synthetic data and confirmed the Redis key and values are excluded. One transient process exit during recording remains unexplained.
