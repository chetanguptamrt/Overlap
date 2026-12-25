# Overlap

[![Compatibility](https://github.com/chetanguptamrt/Overlap/actions/workflows/compatibility.yml/badge.svg?branch=main)](https://github.com/chetanguptamrt/Overlap/actions/workflows/compatibility.yml) · [npm package](https://www.npmjs.com/package/@chetanguptamrt/overlap) · [MIT license](LICENSE) · [Release notes](docs/release-notes.md)

**Can the old version read what the new version just wrote?** Overlap tests rolling deployments and rollbacks by running two revisions of a Node.js API against shared, disposable infrastructure.

In the [order example](examples/orders/server.mjs), v2 stores `units` where v1 expects `quantity`. The write succeeds. The next read on v1 returns HTTP 500. Rolling back leaves the incompatible order in MongoDB.

## Explore six recorded checks

**[Try the interactive demo](https://chetanguptamrt.github.io/Overlap/)** or open [demo-site/index.html](demo-site/index.html) locally. Select **v1 writes** to see a passing read, then **v2 writes** to reproduce the failure in the replay. Switch to **Rollback** or **Worker** to compare the other cases. The replay uses [recorded CLI output](evidence/extended.cast) and needs no services.

![Overlap replay showing a successful v2 order write followed by an HTTP 500 on v1](docs/demo.png)

## How it works

```mermaid
flowchart LR
    A[YAML scenario] --> B[Overlap runner]
    B --> C[Old API]
    B --> D[New API]
    C <--> E[(Shared MongoDB or Redis)]
    D <--> E
    B --> F[Assertions]
    F --> G[Dashboard and CI report]
```

Built for the GeeksforGeeks × OpenAI Build with Codex challenge. [Development evidence](evidence/README.md)

## Try the dashboard

With Node.js 24, npm and MongoDB Server installed, run these commands from the repository root.

```sh
npm ci
npm run ui
```

Open the loopback URL printed after setup. With no local configuration, the dashboard runs the [order API example](examples/orders/overlap.config.yml). A new reader can open a legacy order. An old reader fails when a new order stores `units` in place of `quantity`. Select a scenario to inspect each request, choose **Run again** to repeat both checks, or export the current report as JSON. Stop the server with Ctrl+C between runs. To use Docker for MongoDB, run `npm run ui -- --docker`.

## Check your own Node.js API

With Node.js 24, install [Overlap from npm](https://www.npmjs.com/package/@chetanguptamrt/overlap) in your application root and generate a starter configuration.

```sh
npm install -D @chetanguptamrt/overlap@0.1.0
npx overlap init
```

`init` creates `overlap.config.yml` once. It looks for a direct Node start script, then the package main file, then common server files. Override detection with `npx overlap init --entry src/api.js --health /ready`. Use `--config another.yml` to create a separate file.

Review the selected versions. Overlap prefers a distinct local `main` or `master` branch, then the previous commit, when both commits contain the entry file. Otherwise it starts the working directory twice. The starter expects HTTP 200 from both health routes. A passing starter confirms readiness only. Add a write on one version and a read on the other to test shared data. For example, adapt this complete configuration to your API.

```yaml
entry: server.mjs
versions: { old: main, new: HEAD }
health: /health
scenarios:
  - name: Old reader opens a new order
    steps:
      - version: new
        method: POST
        path: /orders
        body: { item: notebook, quantity: 2 }
        save: order
        expect: { status: 201 }
      - version: old
        method: GET
        path: /orders/${order.id}
        expect: { status: 200, body: { quantity: 2 } }
```

Run `npx overlap test`, `npx overlap test --json` or `npx overlap ui`. Pass `--config path/to/file.yml` for an alternate file. The CLI returns the highest exit code across scenarios. The JSON contains resolved revisions and an array of reports. Paths use the template from the configuration. Mismatch details identify field names and status codes.

- Supply trusted local Git refs. Each snapshot uses a separate temporary checkout. Overlap runs `npm ci --ignore-scripts` when a lockfile exists. Use a directly runnable Node entry point with no build step. Without `versions`, both processes run in the configuration directory and can branch on `OVERLAP_VERSION` (`old` or `new`).
- Both processes must listen on the supplied `HOST` and `PORT`, use the temporary `MONGODB_URI`, and return a successful readiness response within 30 seconds. Use foreground processes and synthetic data. Application code runs locally with your account's filesystem permissions. Use only revisions configured for isolated testing.
- Each scenario starts fresh processes and MongoDB. Steps accept GET, POST, PUT, PATCH or DELETE and an optional JSON body for requests other than GET. A saved JSON object's top-level string or number can be referenced in a later path. Expected body fields are compared exactly, ignoring other top-level fields. Keep credentials out of scenario names, paths and payloads.

## Check a rollback or Redis worker

Run the [order rollback](examples/orders/rollback.yml) and [worker](examples/orders/worker.yml) examples from the repository root.

```sh
node src/cli.ts test --config examples/orders/rollback.yml
node src/cli.ts ui --config examples/orders/worker.yml
```

Each example includes a passing and a breaking scenario. The CLI exits 1 when it detects the intended mismatch. Filter the dashboard by verdict and select a scenario to see the failed step. Export JSON includes every scenario.

- Insert `- rollback: true` after a new-version request and before an old-version check. Overlap stops both processes, restarts only the old entry point, checks readiness and keeps saved response IDs, MongoDB and any Redis data. Only old-version requests can follow the transition.
- Set `redis: { worker: new }` or `redis: { worker: old }` on a scenario to start disposable Redis in Docker. Both processes receive `REDIS_URL` and `OVERLAP_WORKER`. Start the consumer only when `OVERLAP_VERSION === OVERLAP_WORKER`. Rollback selects the old worker.
- After an HTTP request enqueues work, add `- { redisKey: dispatch-result, equals: new-sent, timeoutMs: 5000 }`. Overlap polls a Redis string key for an exact match. Use a distinct key or value for each side effect. The report shows matched, missing or different. The default deadline is five seconds. A failed Redis connection is an execution error.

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
