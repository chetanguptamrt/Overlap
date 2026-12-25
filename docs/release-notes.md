# Overlap preview · Draft release notes

This preview includes YAML-defined HTTP scenarios, Git revision snapshots, an order API example, a loopback dashboard and an installable npm archive. The [CLI](../README.md) also exercises an Express field rename, a rollback that preserves new writes and shared BullMQ jobs.

## Requirements

Use Node.js 24 and npm. MongoDB checks can use a local MongoDB executable or Docker Compose. Redis worker checks require Linux containers and Compose. Run `npm ci`, `npm run typecheck` and `npm run test:docker` from the source root.

## Verification and limitations

The [test log](../evidence/testing.md) records verification. The [terminal demo](../evidence/demo.cast) shows the original fixture results. External scenarios currently support trusted Node HTTP applications using MongoDB. Worker and rollback commands use bundled fixtures. This preview uses the [MIT License](../LICENSE). Publication is on hold.
