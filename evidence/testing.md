# Testing log

Record the date, environment, exact command or procedure, actual outcome, and any failure, fix, or retry. Include a sanitized artifact link when available.

## 2026-12-25 · Repository baseline

- Environment — Windows workspace, PowerShell, and Git.
- Commands — `git status --short`, `git ls-files`, and `git log -1 --oneline`.
- Result — The working tree was clean at intake. Only `README.md` was tracked, at initial commit `5b37208`.
- Runtime coverage — No package manifest, Compose fixture, or application tests existed at intake. See [Milestone 1](../milestone.md) for the first runtime test requirements.

## 2026-12-25 · Documentation verification

- Environment — Windows workspace with PowerShell, Git, and Python.
- Procedure — Ran `git diff --check` and passed an inline verifier to `python -` from PowerShell. The verifier checked the requested Markdown file set, file headings, line endings, trailing whitespace, local link targets, milestone sections and statuses, and the ledger's eight-column format.
- Result — The documentation checks passed. See the [review entry](reviews.md) for the cross-document consistency check.
- Runtime coverage — Application and integration tests are pending implementation.

## 2026-12-25 · Milestone 0 validation

- Environment — Windows PowerShell, Python and Git.
- Procedure — Ran `git diff --check` and `git diff --cached --check`. Piped an inline script to `python -` to resolve relative Markdown links from each file, check table widths and trailing whitespace, and inspect the brief for source domains, HTTP operations, outcomes, and the Vitest expectation. Checked milestone numbering and the eight pending runtime milestones.
- First attempt — The status count assertion failed when the PowerShell pipeline passed a literal em dash to Python. Replaced the literal in the verifier with the ASCII escape `\u2014`. The rerun passed across 12 Markdown files. Git reported line-ending conversion warnings and no whitespace errors.
- Scope — These checks validate documentation. The [planned integration test](../docs/problem-validation.md) will first run in Milestone 1.

## 2026-12-25 · Milestone 1 reproduction

- Windows PowerShell, Node.js 24.15.0, npm 12.2.3, TypeScript 5.9.3 and Vitest 4.1.12. Registry access failed with EACCES in the sandbox. The authorized `npm.cmd install --no-audit --no-fund` retry succeeded. `npm.cmd run typecheck` passed.
- Docker CLI 29.4.0 and Compose 5.1.1. `docker compose config --quiet` passed with a Docker config access warning. The image pull failed because Desktop could not start. Desktop was stopped. No standalone engine was available to verify Compose startup or teardown.
- Native path — Set `MONGOD_BINARY` to the temporary MongoDB 8.0.12 executable extracted from the official checksum-verified archive. The sandbox blocked the first `npm.cmd test` loopback connection with EACCES. Repeating with loopback access passed 1 of 1 tests. Repeated with the installed MongoDB 8.3 executable using the [README commands](../README.md) and passed 1 of 1 again.
- Both successful runs checked two stored document shapes and distinct IDs, two HTTP 200 reads with exact values, then HTTP 500 with `MISSING_NAME` for the v1 read of the v2 record. The test owns a separate directory and process per run. The installed service's database was never used.

### 2026-12-25 · Installation recheck

Repeated the README's native PowerShell test with the installed MongoDB 8.3 executable. Vitest passed 1 of 1 and no temporary fixture directory remained. Initial sandbox command lookup failed. With access to the WinGet directory and a refreshed PATH, `docker version` identified CLI 29.10.2 but could not connect to the default engine pipe. `docker compose version` reported an unknown command.

### 2026-12-25 · Native default and updated Docker installation

- Windows PowerShell — `npm.cmd test` passed 1 of 1 with automatic MongoDB 8.3 discovery. No temporary fixture directory remained. `npm.cmd run typecheck` passed after adding the Vite type reference for the test mode.
- `dockerd --version` reported 29.10.2 and `docker compose version` reported 5.8.1. `docker compose config --quiet` passed. `npm.cmd run test:docker` stopped at the engine check because the default Docker named pipe was unavailable. Compose startup and teardown remain unverified.

### 2026-12-25 · Standalone Linux Docker verification

- Windows 11 Home lacked the WSL runtime. The initial installation needed elevation. Elevated WinGet installed WSL 3.0.5. Imported Alpine 3.25.1 as `OverlapDocker`. Retried package installation after a DNS error. Corrected the WSL boot command and supplied the absolute Docker proxy path after the initial daemon startup failure.
- Verified Docker Engine 29.10.2 and Compose 5.8.1 inside WSL 2. Pulled `mongo:8.0`. Both `npm.cmd run typecheck` and `npm.cmd test` passed.
- `npm.cmd run test:docker` passed 1 of 1. The two same-version reads succeeded and v1 returned the expected HTTP 500 with `MISSING_NAME` for the v2 record. Inside WSL, `docker ps -aq` and `docker volume ls -q` returned empty results and `docker network ls` showed only the three built-in networks.
- Ran `wsl.exe --terminate OverlapDocker` with no containers present, then repeated `npm.cmd run test:docker`. The daemon started automatically, the test passed 1 of 1, and Compose removed the project container and network.

## 2026-12-25 · Milestone 2

Windows PowerShell, Node.js 24 and Vitest 4.1.12. The initial native run passed with a warning that the MongoDB client's timeoutMS option had no effect. Switched to socketTimeoutMS and reran.

- `npm.cmd run typecheck` passed. `npm.cmd test` passed 5/5 with native MongoDB. `npm.cmd run test:docker` passed 5/5 with MongoDB 8.0 in WSL.
- Both modes ran two scenarios concurrently with separate listeners and identical unique probe keys in independent databases. Both runs returned four passed steps followed by the expected v1 read mismatch. A separate injected startup failure returned an execution error. Tests confirmed closed listeners after both paths.
- Unit checks covered matching and empty sequences, step exceptions, early termination and cleanup failure after a mismatch. In OverlapDocker, `docker ps -aq` and `docker volume ls -q` returned no entries and `docker network ls` showed only built-in networks.

## 2026-12-25 - Milestones 3 through 8

Windows PowerShell, Node.js 24, Vitest 4.1.12, native MongoDB 8.3 and WSL Docker with MongoDB 8.0 and Redis 7.4.

- M3: `npm.cmd test` passed nine tests including both field directions with compatible and breaking fixtures.
- M4: `npm.cmd run test:docker -- tests/jobs.test.ts` passed five checks. Type checking exposed a missing list operation on BullMQ's client interface. Switched to a hash with unique keys and repeated all five checks successfully. The lost-observer case closed the queue before observation.
- M5: `npm.cmd test -- tests/customers.test.ts` passed eight checks including both rollbacks. The old listener restarted, a new write succeeded and the preserved customer produced the expected read outcome.
- M6: `npm.cmd test -- tests/cli.test.ts` passed six checks covering text and JSON with exit codes 0, 1 and 2.
- M7: Locally ran `node src/cli.ts mongo --docker --json --compatible` (0) and `node src/cli.ts mongo --docker --json` (1). Hosted workflow and artifact upload await a GitHub run.
- M8: Exported a clean working snapshot using a separate temporary Git index and checkout-index. Ran `npm.cmd ci --no-audit --no-fund`, `npm.cmd run typecheck`, `npm.cmd test` (17 passed, five Docker-only tests skipped), and `npm.cmd run test:docker` (22 passed). npm warned about deprecated transitive packages and a blocked optional msgpackr-extract install script. Both suites ran successfully with the default install policy.
- Recorded four clean-checkout CLI runs in [demo.cast](demo.cast). After the demo, Docker listed no containers or volumes and only its default networks. No native fixture directory remained.

## 2026-12-25 - GitHub Actions on overlap-mvp

Both Ubuntu runs passed npm ci, type checking and the Docker suite. The initial verification commit selected the breaking fixture on push. GitHub recorded exit 1 at the compatibility step and uploaded a 406-byte artifact. The next commit restored the normal push configuration. Its compatible fixture passed and uploaded a 378-byte artifact. Verified the job steps, failure annotation and artifact metadata through GitHub's API. The [demo](demo.md) links both runs and reports. The final workflow uses the manual breaking input to repeat the negative check.

## 2026-12-25 - External projects, dashboard and npm packaging

- Windows, Node 24. Type checking passed. Native Vitest passed 19 with 5 Redis checks skipped. Docker Vitest passed all 24. External cases cover disposable MongoDB across two Node processes, two real Git commits, a changed response field despite HTTP 200, working-copy preservation and invalid YAML structure.
- Chrome showed the failing order read (500), and selecting the passing scenario showed 200. The first browser rerun reported a startup error for the second scenario. A retry passed. The exact cause was undetermined. Increased the external readiness allowance from 15 to 30 seconds and added process-specific startup categories.
- Started the compiled UI. GET /report and two consecutive same-origin POST /run requests each returned one compatible and one incompatible order scenario.
- Ran npm pack and installed the resulting archive in a separate temporary directory. The installed overlap executable ran the packaged order YAML and returned exit 1 with the expected two JSON verdicts. Registry publication and hosted checks of this revision remain pending.

## 2026-12-25 - Action runtime migration

Checked the three official v6 action manifests for node24. Parsed the workflow with Node and yaml and asserted the three action tags, Node 24 setup, always() upload and compatibility.json path. The assertions and git diff --check passed. Hosted verification is pending.

## 2026-12-25 - Node 24 workflow and BullMQ 6

The initial type check rejected queue.client after the BullMQ 6.9.2 upgrade. Switched to queue.backend.client. All five job tests then failed during startup with the Redis client dependency missing. Added ioredis 6.2.0 and reran `npm.cmd run test:docker -- tests/jobs.test.ts` successfully (5/5). Local type checking and build passed. Vitest listed 24 Docker-mode tests.

[GitHub Actions on 1b76a65](https://github.com/chetanguptamrt/Overlap/actions/runs/51812700974) passed installation, type checking, build, Docker suite, compatibility gate and [artifact upload](https://github.com/chetanguptamrt/Overlap/actions/runs/51812700974/artifacts/17858937521). The completed job had zero annotations.

## 2026-12-25 - Milestone 15

Windows PowerShell and Node.js 24. The native npm test suite passed 20 tests with five Docker-only cases skipped. The new test exercised a missing manifest, entry detection, custom health route, existing file protection, Git main and HEAD selection, and validation of an empty scenario list.

Ran `npm pack` and installed the local archive with MongoDB driver 7 into an independent temporary inventory application. The installed `overlap init --health /ready` detected stock.mjs and created a local two-process configuration. Both readiness checks passed (exit 0). Appending a new-version stock write followed by a legacy read reproduced HTTP 409 instead of 200 (exit 1). The temporary project was removed.

## 2026-12-25 - External workers, rollback and dashboard review

The initial Docker authorization review hit a usage limit. On retry after the reset, npm run test:docker -- tests/external.test.ts passed all five external checks with MongoDB and Redis. The native suite passed 22 with six Docker-only cases skipped. Type checking passed.

The first recording attempt stopped with newProcessExited. The cause was undetermined. Added a small allowlist of startup error categories and selected listener ports below the usual ephemeral range. On retry, every suite in the [recording](extended.cast) produced one compatible and one incompatible result, with exit 1. An isolated Node DOM stub exercised scenario selection by verdict, an empty result, rollback readiness and Redis mismatch text. The rendered local MP4 decoded to 418 frames at 10 fps.

## 2026-12-25 - Scoped npm preview

The registry identified the signed-in account as an owner of the chetanguptamrt organization. The scoped package lookup returned 404. This does not reserve the name or prove publication rights. The package remains private.

Type checking and npm audit passed with zero reported vulnerabilities. A targeted tracked-file scan found no matching credentials. The first pack attempt hit a cache permission error. With cache access, npm pack built @chetanguptamrt/overlap@0.1.0-pre.0. The 22 files included the CLI, dashboard, examples, Compose file, README and license.

A fresh temporary Node 24 project installed the archive and reported zero known vulnerabilities. npm warned about deprecated node-abort-controller and blocked the msgpackr-extract install script. Offline npx overlap init detected server.js and offline npx overlap test passed both GET /health assertions. This used the same source twice and did not exercise worker behavior or distinct revisions.

## 2026-12-25 - Public npm release

After browser approval, npm accepted 0.1.0. Initial registry reads returned 404 or a staging placeholder. On retry, latest was 0.1.0 and its SHA-512 integrity matched the local archive. In a fresh Node 24 project, npm install -D @chetanguptamrt/overlap@0.1.0 --prefer-offline --no-fund succeeded with zero known vulnerabilities. npm warned about deprecated node-abort-controller and blocked the msgpackr-extract install script. Offline npx overlap init and npx overlap test passed both health checks against the same source. Separate revisions and worker behavior were outside this smoke test.
## 2026-12-26 - Interactive replay

Used the six results in [extended.cast](extended.cast) to prepare a static replay. The first narrow Chrome screenshot cropped the page because the window exceeded the requested width. Rechecked in a 390 px iframe and a 1264 px desktop viewport. At both widths the six button combinations showed the expected verdict, step count and scenario file with no horizontal overflow. Reviewed the screenshots. These checks cover the replay only.

## 2026-12-26 - GitHub Pages preparation

Parsed the workflow with YAML, checked the main branch trigger, upload path and deployment dependency, compiled the inline script and compared the six step sequences with extended.cast. All checks passed. GitHub reported Pages disabled. Hosted deployment and public access remain unverified.

## 2026-12-26 - GitHub Pages deployment

The first request returned 404 while deployment was pending. After [upload and deployment](https://github.com/chetanguptamrt/Overlap/actions/runs/51830585731) succeeded, the [public URL](https://chetanguptamrt.github.io/Overlap/) returned HTTP 200 without authentication. Its HTML matched the locally tested replay at 13ddf1e after normalizing line endings and the byte order mark.
