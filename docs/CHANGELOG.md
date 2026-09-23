# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.2] - 2026-08-04

### Added

- `twilic ai` subcommands for Twilic AI sessions: `inspect`, `record`, `convert`, `replay`, `diff`, and `benchmark` (optional peer dependency `@twilic/ai`).
- Integration tests for AI session CLI commands (`inspect`, `record`, `convert`, `replay`, `diff`).

## [0.1.1] - 2026-06-08

### Changed

- Migrated CLI argument parsing from manual `process.argv` handling to [commander](https://github.com/tj/commander.js). Help output, `--help` / `-h`, and usage errors are now handled by Commander.

### Fixed

- `devDependencies` entry for `@twilic/core` changed from a local `file:../twilic-js` path to the npm registry (`^3.0.0`), fixing dependency install failures in CI.

## [0.1.0] - 2026-06-08

Initial public release of `@twilic/cli`.

### Added

- `encode` command to encode JSON to Twilic binary format (stdin/file input, stdout/file output, `--hex` flag).
- `decode` command to decode Twilic binary to JSON (stdin/file input, stdout/file output, `--pretty` flag).
- `bench` command to benchmark Twilic encode/decode against msgpack, cbor, bson, and JSON using tinybench and cli-table3.
- `--backend <napi|wasm>` flag on all commands to select the `@twilic/core` runtime backend.
- `--markdown-out <file>` flag on `bench` to append results as a Markdown table.
- CI workflows for format, lint, typecheck, build, commitlint, and PR body validation.
- npm publish workflow with [trusted publishing (OIDC)](https://docs.npmjs.com/trusted-publishers/).
