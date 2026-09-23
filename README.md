# @twilic/cli

CLI tool for encoding, decoding, and benchmarking [Twilic](https://github.com/twilic/twilic) binary data.

## Install

```bash
bun add -g @twilic/cli @twilic/core
```

Or run without installing:

```bash
pnpx @twilic/cli encode --help
```

## Commands

### `encode`

Encode JSON to Twilic binary format.

```bash
# From stdin
echo '{"hello":"world","n":42}' | twilic encode

# From file, output to file
twilic encode -i data.json -o data.twilic

# Hex output (debug)
echo '{"hello":"world"}' | twilic encode --hex
```

Options:

| Flag                  | Description                                |
| --------------------- | ------------------------------------------ |
| `-i, --input <file>`  | Input JSON file (default: stdin)           |
| `-o, --output <file>` | Output file (default: stdout)              |
| `--hex`               | Output as hex string instead of raw binary |

### `decode`

Decode Twilic binary format to JSON.

```bash
# From stdin
cat data.twilic | twilic decode

# From file, pretty-print
twilic decode -i data.twilic --pretty

# Roundtrip
echo '{"hello":"world"}' | twilic encode | twilic decode --pretty
```

Options:

| Flag                  | Description                        |
| --------------------- | ---------------------------------- |
| `-i, --input <file>`  | Input binary file (default: stdin) |
| `-o, --output <file>` | Output file (default: stdout)      |
| `--pretty`            | Pretty-print JSON output           |

> **Note:** Twilic encodes integers as 64-bit values (u64/i64), which are decoded as JavaScript `bigint`. The CLI serializes bigint values as strings to preserve precision.

### `bench`

Benchmark Twilic encoding and decoding against msgpack, cbor, bson, and JSON.

```bash
# Default benchmark
twilic bench

# Specify backend and duration
twilic bench --backend wasm --time-ms 2000

# Save results as Markdown
twilic bench --markdown-out results.md
```

Options:

| Flag                     | Description                                   |
| ------------------------ | --------------------------------------------- |
| `--backend <napi\|wasm>` | Backend to use (default: napi)                |
| `--time-ms <ms>`         | Time per benchmark task in ms (default: 1000) |
| `--warmup-ms <ms>`       | Warmup time in ms (default: 250)              |
| `--markdown-out <file>`  | Append results as Markdown to file            |

### `ai`

Inspect, replay, convert, and record [Twilic AI](https://github.com/twilic/ai) sessions. Requires `@twilic/ai` (optional peer dependency).

```bash
# Inspect a JSONL fixture
twilic ai inspect ../ai/fixtures/chat-deltas.jsonl

# Create a .twai file from JSONL, then inspect it
twilic ai record --input ../ai/fixtures/chat-deltas.jsonl -o chat-deltas.twai
twilic ai inspect chat-deltas.twai

# Replay events (realtime timing with --speed)
twilic ai replay chat-deltas.twai --speed 10

# Convert to JSON or JSONL
twilic ai convert chat-deltas.twai --to jsonl -o chat-deltas.out.jsonl

# Diff two sessions
twilic ai diff before.twai after.twai

# Compare encoding sizes for fixtures
twilic ai benchmark ../ai/fixtures
```

Subcommands:

| Command | Description |
| --- | --- |
| `inspect <file>` | Print session summary (`--json` for JSON output) |
| `replay <file>` | Print events in order (`--json`, `--speed <n>`) |
| `diff <before> <after>` | Compare two sessions (`--json`) |
| `convert <file> --to json\|jsonl` | Convert session format (`-o` output file) |
| `record` | Write `.twai` from JSONL stdin or `--input` (`-o` output, default `run.twai`) |
| `benchmark [fixtures-dir]` | Compare JSON vs `.twai` sizes for `.jsonl` fixtures |

Install the AI package alongside the CLI:

```bash
bun add -g @twilic/cli @twilic/core @twilic/ai
```

## Changelog

See [docs/CHANGELOG.md](docs/CHANGELOG.md).

## Publish to npm

The package ships build artifacts from `dist/`.

Local dry run:

```bash
bun run build
bun pm pack
```

GitHub Actions publish uses [npm trusted publishing (OIDC)](https://docs.npmjs.com/trusted-publishers/)—no long-lived `NPM_TOKEN` secret.

One-time setup on [npmjs.com](https://www.npmjs.com/package/@twilic/cli): open the package → **Settings** → **Trusted Publisher** → **GitHub Actions**, then set **Organization or user** `twilic`, **Repository** `cli`, and **Workflow filename** `publish-npm.yml` (exact name, including `.yml`). See also [GitHub Actions OIDC](https://docs.github.com/en/actions/concepts/security/openid-connect).

Release steps:

1. Update [docs/CHANGELOG.md](docs/CHANGELOG.md) and bump `version` in `package.json`.
2. Create and push matching tag `v<version>`.

Example:

```bash
git tag v0.1.0
git push origin v0.1.0
```

The workflow `.github/workflows/publish-npm.yml` verifies tag/version match, builds, and then runs `npm publish` (OIDC authentication via `id-token: write`).

## Contributing

See [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md).

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
