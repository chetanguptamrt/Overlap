# Design decisions

These decisions guide implementation. See [development decisions](../evidence/decisions.md) for the dated record and [milestones](../milestone.md) for verification requirements.

| Decision | Alternatives considered | Rationale |
| --- | --- | --- |
| Start with two small Express fixtures and MongoDB. | Start with a full runner or require a contributor's application. | A controlled field change makes the mixed-version problem reproducible before generalizing the runner. |
| Use distinct application services and shared, disposable infrastructure in one Compose project per run. | Mock services, reuse a persistent database, or start with Kubernetes. | Real clients see actual storage behavior. Compose gives a local lifecycle and a boundary for state and cleanup. |
| Use ordered, version-targeted scenario steps. | Route through a load balancer or rely on races to expose failures. | Steps can prove which version produced or consumed state, and the same sequence can be repeated locally and in CI. |
| Evaluate explicit assertions and distinguish mismatches from execution errors. | Use log heuristics, manual inspection, or AI-generated judgments as verdicts. | Observed outcomes and named expectations give developers actionable evidence and prevent startup failures from passing. |
| Preserve data across rollback within one run. | Restore a snapshot or rebuild storage before restarting the old version. | The scenario needs to exercise the old version against state already written by the new version. |
| Add Redis for worker coverage and defer the BullMQ dependency to Milestone 4. | Add BullMQ during setup or use Redis alone for all queue checks. | Add BullMQ when testing its producer, worker, retry, or serialization semantics. Direct Redis checks can cover shared Redis state where BullMQ semantics are irrelevant. |
| Start reports with readable terminal output and a stable machine-readable result shape in the CLI milestone. | Build a hosted dashboard or commit to a CI-vendor format first. | Local diagnosis and CI gating can share the same outcomes with minimal infrastructure. |

## Milestone 1 fixture

Use Node.js 24 and npm with a lockfile. Two loopback Express listeners in Vitest keep the initial reproduction small and independently addressable. Default to a disposable native MongoDB process so local development can run without a container engine. `MONGOD_BINARY` overrides executable discovery. The explicit Docker mode uses Compose and `mongo:8.0`. Both paths exercise the same HTTP and database assertions.

## Milestone 2 scenario contract

Use typed step functions and a setup adapter so scenarios can carry IDs across requests without introducing a parser or configuration language. Keep MongoDB and Express in the adapter and fixture. The runner owns ordering, comparison and cleanup. See the [contract](architecture.md).

## Milestones 3 through 7

- MongoDB 8.0 in Compose and native MongoDB exercise both directions. The compatible v2 dual-writes both names and falls back to the legacy field. The breaking fixture writes and requires its own field only.
- Use BullMQ 6.9.2 with Redis 7.4 for both application versions. Vary the greeting payload contract while holding queue dependencies constant. A dual-field payload supports either worker. The single-field case demonstrates rejection. One worker consumes a single-attempt job and the observer checks its terminal state and Redis greeting entries within ten seconds.
- Rollback restarts the Express listeners while retaining the database. Check persistence, old-version read and write access, and the v2 record in that order.
- Use Node.js 24's TypeScript support for the [CLI](../src/cli.ts). Exit codes distinguish success, mismatch and execution error. The workflow consumes the same JSON contract as local runs.

## Open decisions

The project owner selected the [MIT License](../LICENSE). The release channel remains open.

Qdrant and embedding compatibility are possible future extensions.

## External integrations and packaging

Use schema-validated YAML and one directly runnable Node entry point. Trusted revisions share a temporary database and run with a small environment. Git snapshots use isolated indexes, so comparing commits preserves uncommitted work. The local UI and CLI share the HTTP runner. Build JavaScript for installation since the source checkout uses Node's TypeScript support. Keep distribution local during the release hold.
