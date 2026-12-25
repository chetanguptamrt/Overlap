# Terminal demonstration

[Play the local recording](demo.cast) using `asciinema play evidence/demo.cast` from the repository root with an asciinema v2-compatible player. This terminal recording captures actual CLI stdout and exit codes, with command prompts and short pauses added for readability.

| Command | Observed exit | What to look for |
| --- | --- | --- |
| `node src/cli.ts mongo` | 1 | Four passing controls, then MISSING_NAME. |
| `node src/cli.ts mongo --compatible` | 0 | The old reader can read the dual-written record. |
| `node src/cli.ts rollback` | 1 | The saved record survives restart but the old reader rejects it. |
| `node src/cli.ts jobs --compatible` | 0 | A v1 worker consumes the v2 job. |

## Recording checklist

- [x] Run from a clean checkout and confirm exit codes.
- [x] Check the captured output for sensitive data.
- [x] Rehearse startup and verify cleanup.
- [x] Record and review the local CLI walkthrough.
- [x] Link hosted CI runs and downloadable pass and failure artifacts.
- [ ] Add the final release link after publication.

## Hosted demonstration

| Scenario | Run | Report |
| --- | --- | --- |
| Old reader rejects the v2 write | [Exit 1](https://github.com/chetanguptamrt/Overlap/actions/runs/51804743274) | [Failure artifact](https://github.com/chetanguptamrt/Overlap/actions/runs/51804743274/artifacts/17855329122) |
| Dual-write fixture passes | [Exit 0](https://github.com/chetanguptamrt/Overlap/actions/runs/51804853008) | [Success artifact](https://github.com/chetanguptamrt/Overlap/actions/runs/51804853008/artifacts/17854664848) |

GitHub requires sign-in for artifact downloads and retains them for a limited time. See the [test log](testing.md) and [draft release notes](../docs/release-notes.md).

## Expanded local walkthrough

Run `npm run ui` in the project root. Open the printed address, select both order directions and compare the HTTP 200 and 500 reads. Rerun and export JSON. Show the [scenario](../examples/orders/overlap.config.yml) and the [Git comparison test](../tests/external.test.ts). The earlier terminal recording covers only the original built-in scenarios.

[Replay the expanded recording](extended.cast) with `asciinema play evidence/extended.cast`. It captures the HTTP, rollback and Redis examples in sequence. Each example deliberately exits 1 because one of its two directions or cases breaks. The local silent MP4 presentation shortens startup waits and adds explanatory captions to the recorded output.
