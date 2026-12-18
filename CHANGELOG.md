# Tiza Engine changelog

[Engineering notes](docs/ENGINE.md) · [Verification results](docs/PROGRESO.md) · [GitHub releases](https://github.com/karatekah/tiza/releases)

Each version below names a Git tag. Commit subjects describe changes in English. The package, game runtime, plugin manifests and replay format have independent versions.

## [1.0.0-rc.1](https://github.com/karatekah/tiza/compare/v0.7.0...v1.0.0-rc.1) · Release candidate

- Run Node 24 and Chromium checks in CI, trace stages with OpenTelemetry and produce a source archive with a SHA-256 checksum.
- Compare cold verification against the original baseline, batch idle browser frames after replay parity and keep real input, rendering and offline checks.
- Route minimized configuration failures to the local repair agent. Leave the original failure visible in CI.
- Verify that a killed server can resume a job without publishing twice. Rebuild missing or altered local outputs.
- Test the HTTP provider contract with simulated responses. Live model calls and Firebase deployment remain outside this candidate's verified coverage.

The public demo serves approved examples. Local configurations and installed plugins support other themes without model credentials. Stable 1.0.0 is pending.

## [0.7.0](https://github.com/karatekah/tiza/compare/v0.6.0...v0.7.0)

Persist jobs in SQLite, bound worker and browser concurrency, and expose cancellation, retries, metrics, versions and replay.

## [0.6.0](https://github.com/karatekah/tiza/compare/v0.5.0...v0.6.0)

Generate seeded scenarios, shrink failing inputs and replay regression cases with fast-check.

## [0.5.0](https://github.com/karatekah/tiza/compare/v0.4.0...v0.5.0)

Isolate the public catalog, verify local games without keys and cache compatible stages by content.

## [0.4.0](https://github.com/karatekah/tiza/compare/v0.3.0...v0.4.0)

Resume workflows from checkpoints, enforce time budgets and validate incremental patches against prior scenarios.

## [0.3.0](https://github.com/karatekah/tiza/compare/v0.2.0...v0.3.0)

Separate game plugins and include only the selected mechanic and its declared dependencies in each standalone HTML file.

## [0.2.0](https://github.com/karatekah/tiza/compare/v0.1.1...v0.2.0)

Record deterministic input traces, replay in Node and Chromium and locate the first divergent step.

## [0.1.1](https://github.com/karatekah/tiza/tree/v0.1.1)

Validate tool reports, block contradictory checks and distinguish generation, offline verification and publication.
