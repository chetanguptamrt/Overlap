# Milestones

Milestones 0 through 7 are complete. Release publication remains open. Check off tasks as evidence is recorded. Use **Completed** only when all acceptance criteria and test requirements are met. Record meaningful updates in the [evidence ledger](evidence/ledger.md) and test outcomes in the [testing log](evidence/testing.md).

## Milestone 0 · Project setup and problem validation

**Status** — Completed

**Goal** — Define a small MVP and validate a concrete mixed-version deployment failure worth reproducing.

**Tasks**

- [x] Create the contributor guide, architecture, roadmap, and evidence templates.
- [x] Confirm the old-reader failure against Logto's documented deployment incident.
- [x] Write the failure sequence and expected outcome in the [Milestone 1 reproduction brief](docs/problem-validation.md).

**Expected deliverables** — Documentation foundation and a validated reproduction brief.

**Acceptance criteria** — The scope, affected read and write paths, and observable failure are recorded with the validation source.

**Test requirements** — Verify local documentation links and consistency. Define the expected integration test outcome for Milestone 1.

**Evidence** — The [incident analysis and fixture contract](docs/problem-validation.md) identify both versions, the affected paths, and the expected mismatch. See the [documentation checks](evidence/testing.md) and [acceptance review](evidence/reviews.md).

## Milestone 1 · Minimal Express and MongoDB compatibility reproduction

**Status** — Completed

**Goal** — Demonstrate a mixed-version failure with two small Express versions and disposable MongoDB.

**Tasks**

- [x] Choose Node.js, package manager, and image versions. Add TypeScript, Vitest, a lockfile, and the Compose fixture.
- [x] Implement old and new endpoints that model the documented field change.
- [x] Document how to run and tear down the fixture.
- [x] Make native MongoDB the default and expose Docker through a separate test command.
- [x] Verify Compose startup and teardown on a running local Linux Docker Engine. Both [WSL runs](evidence/testing.md) passed, including a cold start.

**Expected deliverables** — Runnable reference apps, Compose fixture, and a reproducible Vitest integration test.

**Acceptance criteria** — Both versions work on their own fixtures. The cross-version sequence demonstrates the expected break. Teardown removes the run-owned environment.

**Test requirements** — Use real MongoDB. Assert both same-version controls and the expected mixed-version failure.

## Milestone 2 · Mixed-version execution engine

**Status** — Completed

**Goal** — Run the reproduction as an ordered scenario with explicit version targeting.

**Tasks**

- [x] Define the initial [scenario format and reference application contract](docs/architecture.md).
- [x] Implement lifecycle management, readiness deadlines, and ordered step execution.
- [x] Capture assertion failures and execution errors and guarantee a teardown attempt.

**Evidence** — The [verification log](evidence/testing.md) records successful native and Compose runs, concurrent isolation and cleanup checks.

**Expected deliverables** — Minimal runner and one reference scenario.

**Acceptance criteria** — The runner targets each version explicitly, captures the reproduction's verdict, and keeps simultaneous runs isolated.

**Test requirements** — Check step order and error classification. Exercise startup failure, teardown after a failure, and concurrent project isolation using disposable infrastructure.

## Milestone 3 · MongoDB compatibility checks

**Status** — Completed

**Goal** — Detect incompatibilities across both MongoDB write and read directions.

**Tasks**

- [x] Add old-write/new-read and new-write/old-read scenarios.
- [x] Add compatible and incompatible fixtures for the selected field change.
- [x] Include version, step, and sanitized assertion context in results.

**Expected deliverables** — Bidirectional MongoDB scenario suite.

**Acceptance criteria** — The compatible fixture passes both directions. Incompatible cases fail at the expected read step with a useful assertion message.

**Test requirements** — Run both directions against real MongoDB with clean fixtures and assert exact expected outcomes.

## Milestone 4 · Redis and BullMQ compatibility checks

**Status** — Completed

**Goal** — Verify shared jobs can cross producer and worker versions.

**Tasks**

- [x] Define the Redis and BullMQ version matrix and choose the first job contract.
- [x] Add disposable Redis and introduce BullMQ where the scenario exercises its queue behavior.
- [x] Control consumer version and assert job completion and side effects within a deadline.

**Expected deliverables** — Cross-version worker fixtures, shared queue scenario, and documented BullMQ decision.

**Acceptance criteria** — Each supported producer-to-worker direction shows the expected terminal state and side effect. An incompatible job is reported with producer and consumer context.

**Test requirements** — Use real Redis and the selected queue implementation. Exercise both directions, incompatible input, and an infrastructure error that prevents observation.

## Milestone 5 · Rollback testing

**Status** — Completed

**Goal** — Prove whether the old version can resume after the new version writes to shared state.

**Tasks**

- [x] Check the old version on the initial state and write through the new version.
- [x] Stop the new version and resume the old version against the same state.
- [x] Assert old-version readiness and selected read and write operations.

**Expected deliverables** — A rollback scenario with compatible and incompatible fixtures.

**Acceptance criteria** — Post-rollback checks exercise data written by the new version. The scenario distinguishes a demonstrated rollback regression from an execution error that prevents evaluation.

**Test requirements** — Show a working rollback and a rollback regression with disposable MongoDB. Verify that the new write survives the application version transition.

## Milestone 6 · Reports and CLI experience

**Status** — Completed

**Goal** — Make scenarios easy to run and outcomes easy to consume locally or in CI.

**Tasks**

- [x] Define CLI commands and exit-code mapping.
- [x] Add terminal and machine-readable reports with run and step context.
- [x] Document an example invocation and how to interpret the result.

**Expected deliverables** — CLI, report contract, and usage examples.

**Acceptance criteria** — Success exits zero. Compatibility failures and execution errors produce unsuccessful runs and are distinguishable in the reports. Results contain actionable, sanitized step details.

**Test requirements** — Exercise CLI invocations for passing, incompatible, and execution-error cases and validate both report formats.

## Milestone 7 · GitHub Actions integration

**Status** — Completed

**Goal** — Run tests and enforce compatibility outcomes in GitHub Actions.

**Tasks**

- [x] Add a workflow for type checking, unit tests, and Compose-backed integration tests.
- [x] Run the compatibility CLI and publish sanitized reports on [success and failure](evidence/demo.md).
- [x] Document how a repository can use the result as a CI gate.

**Expected deliverables** — Checked-in workflow and a CI usage example.

**Acceptance criteria** — Passing runs succeed, an intentionally incompatible CLI run fails the gate, and reports are available for diagnosis.

**Test requirements** — Verify both gate outcomes in GitHub Actions, confirm report upload after failure, and check teardown behavior.

## Milestone 8 · Testing, documentation, release, and demo

**Status** — In Progress

**Goal** — Deliver a reproducible release and challenge demo backed by actual execution evidence.

**Tasks**

- [x] Rehearse clean-checkout setup and run the full test suite.
- [x] Review documentation and prepare [draft release notes](docs/release-notes.md).
- [x] Record the [local demo](evidence/demo.md) and link its test evidence.
- [x] Apply the [MIT License](LICENSE).
- [x] Link the hosted CI artifacts in the demo.
- [ ] Select a release channel, publish and link the release.

**Expected deliverables** — Verified setup guide, release artifacts, completed evidence pack, and demo recording.

**Acceptance criteria** — A fresh checkout can run the documented examples. The release includes the selected license. The demo shows observed outcomes and links to the corresponding results.

**Test requirements** — Run the documented commands from a clean checkout and record local and CI results. Verify both representative pass and fail scenarios and the links in the release and evidence pack.

## Milestone 9 - User-defined scenarios

**Status** - Completed

**Goal** - Let developers describe HTTP checks using validated YAML.

- [x] Validate ordered steps and response references.
- [x] Compare statuses and selected JSON fields while excluding response values from reports.

**Acceptance and tests** - The order example saves an ID and checks it on the other version. An empty suite is rejected.

## Milestone 10 - External Node.js applications

**Status** - Completed

**Goal** - Run two trusted local Git revisions against a shared temporary MongoDB.

- [x] Resolve revisions, isolate checkouts, start processes, wait for readiness and tear down.
- [x] Verify two real commits with different HTTP 200 response bodies and preserved working files.

**Acceptance and tests** - [External integration tests](tests/external.test.ts) pass with native and Compose MongoDB.

## Milestone 11 - Order API example

**Status** - Completed

- [x] Provide an executable [order scenario](examples/orders/overlap.config.yml).
- [x] Verify a successful new reader and a broken legacy reader against real writes.

## Milestone 12 - Local dashboard

**Status** - Completed

- [x] Present versioned step results, a rerun action and downloadable JSON.
- [x] Verify both scenario views and successive localhost reruns.

## Milestone 13 - Installable CLI

**Status** - Completed

- [x] Compile an npm executable, package its runtime assets and verify installation in a separate directory.

## Milestone 14 - Final release and challenge demonstration

**Status** - In Progress

- [x] Verify the local order example and built dashboard.
- [x] Record the [expanded walkthrough](evidence/extended.cast).
- [x] Verify the updated [hosted workflow](https://github.com/chetanguptamrt/Overlap/actions/runs/51812700974) and confirm the Node 20 warning is resolved.
- [ ] Complete publication from Milestone 8 once the release hold is lifted.

See the [verification log](evidence/testing.md) for these checks.

## Milestone 15 - Developer onboarding

**Status** - Completed

**Goal** - Generate a validated starting configuration from a Node.js application.

- [x] Discover the package, server entry and available Git baseline.
- [x] Generate a readiness scenario with explicit overrides and protect existing files.
- [x] Validate setup inputs and provide actionable errors.
- [x] Install the packed CLI in an independent inventory application and verify a cross-version failure.

**Acceptance and tests** - The [CLI tests](tests/init.test.ts) verify discovery, file preservation and malformed configuration handling. The [testing log](evidence/testing.md) records the separate application exercise.

## Milestone 16 - External workers and rollback

**Status** - Completed

- [x] Select a Redis worker in YAML, verify side effects with deadlines and mask their values.
- [x] Restart the old application with saved IDs and preserved database state.
- [x] Test each producer direction and both rollback outcomes with disposable services.

## Milestone 17 - Dashboard review

**Status** - Completed

- [x] Add verdict filtering, selected scenario titles and an empty state.
- [x] Show rollback readiness and Redis outcomes separately from HTTP statuses.
- [x] Check rendering and update the project guide.

## Milestone 18 - Distribution

**Status** - Completed

- [x] Prepare a local npm archive and draft release notes.
- [x] Confirm npm organization ownership and [verify the scoped preview](evidence/testing.md).
- [x] Obtain owner approval for merging and publishing v0.1.0.
- [x] Verify the [GitHub release](https://github.com/chetanguptamrt/Overlap/releases/tag/v0.1.0) after compatibility tests passed.
- [x] Verify the [published npm package](https://www.npmjs.com/package/@chetanguptamrt/overlap) in an isolated application.

## Milestone 19 - Challenge demonstration

**Status** - In Progress

- [x] Capture the expanded CLI walkthrough and prepare [submission copy](evidence/submission.md).
- [x] Prepare the form details and a local evidence PDF for the GeeksforGeeks submission form.
- [x] Verify six recorded cases in a local interactive demo at mobile and desktop widths.
- [x] Prepare a GitHub Pages workflow that uploads only the demo HTML.
- [x] Publish the [interactive demo](https://chetanguptamrt.github.io/Overlap/) and verify its public URL.
- [ ] Obtain permission to submit and verify the submission receipt.
