# Overlap preview · Draft release notes

This source preview runs three built-in deployment compatibility examples. It exercises an Express field rename in both directions, a rollback that preserves new writes, and BullMQ greeting jobs shared across worker versions. The [CLI](../README.md) offers terminal and JSON output with separate exit codes for mismatches and execution errors.

## Requirements

Use Node.js 24 and npm. MongoDB checks can use a local MongoDB executable or Docker Compose. Redis worker checks require Linux containers and Compose. Run `npm ci`, `npm run typecheck` and `npm run test:docker` from the source root.

## Verification and limitations

The [test log](../evidence/testing.md) records verification. The [terminal demo](../evidence/demo.cast) shows example results. The fixtures vary application data contracts while keeping database and queue versions fixed. Additional applications require a TypeScript adapter. This preview uses the [MIT License](../LICENSE). Version selection and publication remain pending.
