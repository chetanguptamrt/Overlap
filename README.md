# Overlap

Overlap is a deployment compatibility testing tool being built for the GeeksforGeeks × OpenAI Build with Codex challenge. It runs bundled Express and BullMQ fixtures against disposable databases. Testing an external application currently requires writing a TypeScript adapter.

## The problem

During a rolling deployment, old and new replicas may use the same database and queue. During a rollback, the previous version returns to a data store the new version may already have changed. Testing each version against its own fixtures can pass even when one version cannot read the other's documents or process its jobs.

## Run a compatibility check

Use Node.js 24 and npm. Run `npm ci` in the repository root. Install MongoDB Server for native runs or use Docker with Linux containers and the Compose plugin.

| Command | Expected outcome |
| --- | --- |
| `node src/cli.ts mongo` | Exit 1. The old reader rejects a v2 document missing `name`. |
| `node src/cli.ts mongo --reverse` | Exit 1. The new reader requires `displayName`. |
| `node src/cli.ts mongo --compatible --json` | Exit 0. The new version writes both fields and reads either. |
| `node src/cli.ts rollback --compatible` | Exit 0. A restarted v1 reads the preserved v2 record. |
| `node src/cli.ts rollback` | Exit 1. The restarted reader rejects the preserved record. |
| `node src/cli.ts jobs --compatible` | Exit 0. BullMQ completes one greeting job using disposable Redis. |
| `node src/cli.ts jobs --reverse` | Exit 1. The v2 worker rejects the old payload. |

Append `--docker` to MongoDB or rollback commands to use Compose. Jobs always use Compose. The default writer is v2. Use `--reverse` for a v1 writer in MongoDB and worker scenarios. The default fixtures deliberately break compatibility. Use `--compatible` to exercise the working transition.

The [runner](src/runner.ts) stops on the first mismatch. Exit codes are 0 for `compatible`, 1 for `incompatible` and 2 for `execution-error`. Use `--json` to get one JSON object on stdout with `scenario`, `verdict`, ordered `steps` and `errors`. Each evaluated step carries its version, status and synthetic expected and observed values. Diagnostics go to stderr. See the [architecture](docs/architecture.md) and [design decisions](docs/design-decisions.md).

## Example

Suppose version 1 expects a customer document with a `name` field. Version 2 starts writing only `displayName`. Each version can pass its own tests, but a request routed to version 1 after a version 2 write may fail. An Overlap scenario would write through version 2, fetch the same record through version 1, and check the HTTP response and returned name. The rollback scenario would stop version 2, resume version 1 against the same database, and run an old-version smoke check.

## Installation and development

From the repository root, use Node.js 24 and npm. Install the locked dependencies and type-check the fixture.

```sh
npm ci
npm run typecheck
```

**Native MongoDB (default)** — Install MongoDB Server and run the integration test directly.

```sh
npm test
```

Windows users can use the standard MongoDB installation directory. The fixture selects the highest installed version there, then falls back to `mongod` on PATH if no installation is found. Other platforms use PATH. Set `MONGOD_BINARY` to override discovery, for example in PowerShell.

```powershell
$env:MONGOD_BINARY = 'C:\Program Files\MongoDB\Server\8.3\bin\mongod.exe'
npm.cmd test
Remove-Item Env:MONGOD_BINARY
```

The test launches a private loopback process with a fresh temporary data directory and a 256 MiB WiredTiger cache. It stops that process and removes its directory on cleanup. Both paths use synthetic data and accept no external database URI.

**Optional Docker Compose run** — With a running local Linux Docker Engine and the Compose plugin, run the same test in Docker mode.

```sh
npm run test:docker
```

This command checks the engine, runs `docker compose up` with a unique project name, waits for MongoDB 8.0, and discovers its dynamically assigned loopback port. The Express servers run locally. Cleanup closes the servers and client and runs `docker compose down --volumes` for that project. After a forced interruption, use `docker compose -p <printed-project-name> down --volumes` from the repository root.

On Windows, if a WSL 2 distribution named `OverlapDocker` is installed, the test runs Docker commands inside it. Explicit `DOCKER_HOST` or `DOCKER_CONTEXT` settings take precedence. Other installations use the Docker CLI on PATH. To inspect the dedicated engine or run manual cleanup, prefix the Docker command with `wsl.exe -d OverlapDocker --`, for example `wsl.exe -d OverlapDocker -- docker ps`.

The native suite skips the five Redis tests. The Docker suite exercises both databases, including concurrent project isolation and teardown.

## GitHub Actions

The [workflow](.github/workflows/compatibility.yml) runs on pushes and pull requests. It installs locked dependencies, type-checks, runs the Docker suite and gates on the compatible MongoDB fixture. A manual dispatch with `breaking` enabled exercises exit 1. The upload step runs even after a failed gate and saves `compatibility.json` when produced. After the workflow runs, select the compatibility job as a required branch check to enforce the gate. This example validates the bundled customer scenario.

## Roadmap

The [milestone roadmap](milestone.md) tracks setup and problem validation, the Express and MongoDB reproduction, mixed-version execution, MongoDB and worker checks, rollback testing, reporting and CLI, GitHub Actions, and release and demo preparation.

## Contributing

Read [AGENTS.md](AGENTS.md), pick a milestone task, and keep changes independently verifiable. Use disposable services and synthetic data for integration tests. Submit the relevant checks and their results with the change. Update the roadmap and [Codex Evidence Pack](evidence/README.md) as work progresses.

## License

Overlap is available under the [MIT License](LICENSE).
