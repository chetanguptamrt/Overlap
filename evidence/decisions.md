# Development decisions

## 2026-12-25 · Establish the project scope

- Scope this setup to documentation. Capture the proposed field-change reproduction and keep problem validation open in Milestone 0.
- Implement the reproduction with Express and disposable MongoDB before building a reusable mixed-version runner.
- Add Redis in the worker milestone. Defer BullMQ until the first worker fixture establishes the queue semantics it needs.
- Keep compatibility verdicts tied to explicit assertions. Preserve the new version's writes across the rollback transition so the old version exercises changed state.
- Defer Qdrant and embedding work until after the MVP.

See [design decisions](../docs/design-decisions.md) for alternatives and rationale and the [roadmap](../milestone.md) for acceptance criteria.

## 2026-12-25 · Select the first failure to reproduce

Use Logto's shared-database incident to validate the risk of an old reader encountering changed state. Model that dependency with a synthetic MongoDB field rename. Check returned values as well as status codes because Cloudflare observed incorrect values on one consumer version. Require the specific missing-field error to establish the intended reproduction. [Sources and expected observations](../docs/problem-validation.md)

## 2026-12-25 · Milestone 1 runtime

Use Node.js 24, npm, and two Express listeners in Vitest. The Docker CLI targets a local Linux engine with a unique Compose project per run. To accommodate a machine without a standalone engine and the preference to avoid Docker Desktop, support a native MongoDB executable with a temporary database directory and a bounded WiredTiger cache. Both modes run the [same test](../tests/customers.test.ts).

## 2026-12-25 · Milestone 2

Use a TypeScript scenario factory to isolate IDs per run. The runner compares explicit observations and retains mismatches even when cleanup fails. Compose commands execute asynchronously so simultaneous runs can make progress. [Contract](../docs/architecture.md)

## 2026-12-25 - MVP checks and delivery

Use dual writes and fallback reads as the working field migration. Use BullMQ 5 with Redis 7.4 to test a real single-attempt job and count greeting side effects. Keep the worker checks in Docker mode. Restart the Express listeners on rollback while retaining database state. Use the Node.js 24 CLI's exit status as the workflow gate. [Rationale](../docs/design-decisions.md)

## Licensing

The project owner selected the [MIT License](../LICENSE) on 2026-12-25. The copyright notice uses the name on the repository's initial commit.

## 2026-12-25 - Release hold

Prioritize trusted Node applications, local Git comparisons and a local dashboard. Deliver the CLI as an npm archive for local installation. Public release is deferred.
