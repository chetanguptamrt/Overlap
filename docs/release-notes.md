# Overlap preview · Draft release notes

This preview includes YAML-defined HTTP scenarios, Git revision snapshots, an order API example, a loopback dashboard and an installable npm archive. The [CLI](../README.md) also exercises an Express field rename, a rollback that preserves new writes and shared BullMQ jobs.

## Requirements

Use Node.js 24 and npm. MongoDB checks can use a local MongoDB executable or Docker Compose. Redis worker checks require Linux containers and Compose. Run `npm ci`, `npm run typecheck` and `npm run test:docker` from the source root.

## Verification and limitations

The [test log](../evidence/testing.md) records verification. The [expanded demo](../evidence/extended.cast) covers external order reads, process rollback and Redis worker effects. Use `overlap init` to generate a readiness scenario. External applications must run as trusted Node HTTP processes and honor the injected environment. Redis assertions check string values. This preview uses the [MIT License](../LICENSE). Publication is on hold.
