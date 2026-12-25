# Architecture

The CLI and Vitest use the same TypeScript runner. Express versions run on separate loopback ports in the Node.js process. They share a database provisioned by the [infrastructure adapter](../src/infrastructure.ts). Worker runs use a disposable Redis service. See the [fixture instructions](../README.md).

## Modules

| Module | Responsibility |
| --- | --- |
| Express reference applications | Provide two versioned fixtures with intentional differences and observable behavior. |
| Environment lifecycle | Start the versioned services and shared backing services, wait for readiness, and tear down run-owned containers, networks, and volumes. |
| Scenario runner | Execute ordered steps, target versions explicitly, and carry fixture identifiers and observations between steps. |
| Scenario operations | Drive HTTP requests, seed or inspect MongoDB fixtures where needed, and submit or inspect jobs when worker scenarios are added. |
| Assertions | Evaluate explicit expectations against observed responses, documents, job state, and side effects. |
| Reporter and CLI | Present outcomes with the scenario, step, and version context. Expose a CI-compatible exit status once the CLI exists. |

## Milestone 2 runner contract

Call [runScenario](../src/runner.ts) with a setup function and a fresh, nonempty array of TypeScript steps. Setup registers cleanup as resources are acquired and returns a target for each of `v1` and `v2`. The [reference adapter](../src/environment.ts) waits for a database ping and two listening HTTP servers. Server selection has a ten-second deadline, socket inactivity a fifteen-second limit, and each listener and HTTP request a five-second deadline.

Each step names its version and checks the selected target. Keep intermediate values such as IDs in the scenario factory's per-run closure. Return sanitized expected and observed values for strict deep comparison. Throw when an operation prevents evaluation. The runner stops on the first mismatch or exception and disposes resources in reverse acquisition order. The result includes ordered step records, a verdict and error phases. A teardown error changes the verdict to `execution-error` while preserving any previous mismatch.

## Mixed-version topology

Each Compose run owns a unique project, network and disposable volumes. The native MongoDB path owns a temporary data directory and local server process. The same-version controls run before the cross-version customer read. Rollback stops v2, restarts v1 against the same database and verifies the preserved record and old-version operations.

The [worker fixture](../src/jobs.ts) creates a BullMQ queue, submits one greeting and starts only the designated consumer. It records each greeting under a distinct Redis hash key so duplicate side effects are observable. Worker runs exercise both producer directions in separate environments. A known missing-field rejection is a mismatch. Unexpected worker exceptions and loss of observation are execution errors.

The runner must be able to address each version explicitly. Keep infrastructure ports private. If a host-based test runner needs access, publish only the required ports on loopback and avoid collisions across runs. Use synthetic data and test credentials throughout. Preserve state across steps within one scenario. Between independent scenarios, start with a known clean fixture state.

## Scenario execution

1. Start the required backing services and wait for readiness with a bounded deadline.
2. Start the application versions required by the scenario and check readiness. Seed any fixture inputs and record which versions and services are in use.
3. Execute operations in order. A MongoDB scenario writes through one version and reads through the other. A worker scenario directs a job to the intended consumer version using controlled worker activation, or observes the actual consumer when the scenario explicitly tests coexistence.
4. In a rollback scenario, establish that the old version works on the starting state, run new-version writes, stop the new version, and start or resume the old version against the same state. Check that both the transition and old-version operations meet the scenario's expectations.
5. Evaluate observed responses, documents, or job outcomes against explicit assertions. Use bounded polling for asynchronous outcomes.
6. Capture results, tear down only this run's resources, and report any teardown error.

## Assertions and reporting

An assertion identifies an expected value or condition and records the observed outcome at a named step. A scenario passes when all required operations and assertions complete successfully. A demonstrated mismatch is a compatibility failure. An infrastructure, readiness, or tooling error that prevents evaluation is an execution error. If cleanup fails, report it alongside any already observed assertion result and keep the overall run unsuccessful.

For worker scenarios, an expected terminal state or side effect may have a scenario deadline. Missing it can be a compatibility failure when the worker and observation path remain healthy. Loss of the observation path is an execution error. Store enough sanitized context to reproduce results without exposing credentials or sensitive payloads.

## Extension points

New operations and assertions can be added once another scenario requires them. Future Qdrant and embedding checks could add disposable vector storage plus explicit checks for vector dimensions, collection settings, and model-version metadata. Their data contracts and evaluation criteria will be decided separately.

## External HTTP applications

The YAML loader validates the scenario before provisioning. A local Git comparison resolves both commit IDs and uses a temporary index per checkout. The snapshots live for one suite. Each scenario receives fresh foreground Node processes and a fresh MongoDB instance. Application code must use the supplied loopback binding and database configuration. Readiness uses the configured health route with a 30-second deadline. HTTP steps reject off-origin URLs and disable redirects. Response references are scoped to one scenario.

The loopback-only Express dashboard holds the latest suite result in memory. Only a same-origin POST can rerun the configured suite. The server rejects overlapping requests and offers the same report as the CLI through GET /report. The UI displays only status and field mismatch metadata.

## External worker and rollback steps

A scenario with redis.worker provisions a disposable Redis instance. Both processes receive the same REDIS_URL and worker selection. The application activates the nominated consumer. A redisKey check polls a string key and reports a match, a different value or an absent key. Connection exceptions become execution errors. The check verifies the observable effect. Apps that need job-level diagnostics should expose a test endpoint for explicit HTTP assertions.

A rollback step disposes both application processes and starts the old entry with the original database endpoints. The worker selection changes to old. A successful health check allows subsequent steps to reuse earlier saved IDs. Configuration validation rejects new-version requests after the transition.
