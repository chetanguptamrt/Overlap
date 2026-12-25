# Working on Overlap

Overlap is a deployment compatibility testing tool for rolling deployments and rollbacks. It will run old and new application versions against shared, disposable infrastructure and evaluate explicit assertions. See the [architecture](docs/architecture.md) and [milestones](milestone.md) before changing behavior.

## Architecture and stack

- Use Node.js and strict TypeScript. Use Express for the reference applications, MongoDB for document fixtures, and Redis for worker scenarios.
- Use Docker and Docker Compose for disposable environments, Vitest for tests, and GitHub Actions for CI. Introduce BullMQ only when the worker milestone needs to verify BullMQ-specific behavior.
- Keep environment lifecycle, scenario execution, assertions, and reporting separate. Keep reference application behavior in fixtures. See the [design decisions](docs/design-decisions.md).

## Coding and TypeScript

- Follow existing naming and formatting. Prefer named functions and descriptive types. Keep modules focused and changes small enough to verify independently.
- Enable strict type checking. Use `unknown` at untrusted boundaries and validate before narrowing. Prefer explicit types for exported contracts and avoid `any`, non-null assertions, and unchecked casts.
- Handle startup, timeouts, partial failure, and teardown explicitly. Clean up resources the run owns, including after assertion failure.
- Reuse existing modules and use platform features where they suffice. Add dependencies and abstractions when a concrete use case requires them. Keep Qdrant, embedding checks, and distributed orchestration outside the MVP.

## Testing and security

- Use Vitest for deterministic unit tests and real integration tests against disposable MongoDB and Redis when applicable. Cover working and incompatible cases and verify that setup or execution errors cannot become compatibility passes.
- Give each test run an isolated environment. Use synthetic fixtures and test credentials. Never point tests at production or persistent shared services.
- Keep credentials, connection strings with secrets, and sensitive payloads out of commits, logs, reports, and evidence. Bind any required host ports to loopback.
- Use explicit assertions and actual execution to determine compatibility. Never use AI-generated opinions as check results.
- Run the tests relevant to the change and record actual outcomes. Never claim a feature works without running its tests. Record skipped or blocked checks with their reasons.

## Documentation and Git

- Update the README and architecture or decision records when behavior or boundaries change. After meaningful work, update both [milestone.md](milestone.md) and [evidence/ledger.md](evidence/ledger.md). Record test runs, failures, reviews, and follow-up checks in the relevant [evidence files](evidence/README.md).
- Check off tasks based on evidence. Mark a milestone complete only when its acceptance criteria and test requirements are met. Use TODO for unknown evidence metadata.
- Keep each commit focused. Use a short imperative subject, such as `Document mixed-version scenarios`. Review the diff and exclude generated files, local configuration, and secrets.
- In pull requests, describe the behavior change, link its milestone and evidence, and list checks run and any gaps.
