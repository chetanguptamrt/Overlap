# Overlap - Challenge submission draft

## The problem

A new application version writes an order with a field called units. An older replica still expects quantity. Both applications can pass their individual tests, yet the next read fails during a rolling deployment.

## What we built

Overlap runs two trusted Node.js versions against disposable infrastructure. Developers describe requests in YAML, pass saved IDs between versions, check Redis side effects and restart the old application against preserved state. The local dashboard shows the failed step and the CLI returns an exit code for CI.

## Reproduce the demonstration

Check out [overlap-mvp](https://github.com/chetanguptamrt/Overlap/tree/overlap-mvp). Use Node.js 24, MongoDB Server and Docker Compose. Run `npm ci`, then `npm run ui`. Select each order scenario. Run `node src/cli.ts test --config examples/orders/worker.yml` to see a worker consume jobs across versions and a legacy worker reject the renamed field.

## Development with Codex

Codex helped research deployment incidents, design the scenario runner, implement the fixtures, diagnose integration failures and test the CI gate. The [ledger](ledger.md), [verification log](testing.md) and [recording](extended.cast) document that work.
