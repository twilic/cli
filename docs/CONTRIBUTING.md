# Contributing

Thank you for improving `@twilic/cli`.

## Scope

This repository contains:

- CLI entry point and command routing (`src/index.ts`)
- `encode`, `decode`, and `bench` subcommands (`src/commands/`)
- Shared stdin/file I/O utilities (`src/io.ts`)

Keep changes aligned with the normative spec in [twilic/twilic](https://github.com/twilic/twilic) and the core bindings in [twilic/twilic-js](https://github.com/twilic/twilic-js).

## Development

Requirements:

- Node.js 24+
- Bun 1.4.2

javascript, typescript, json, and markdown formatting uses oxfmt with the shared ultracite preset.

```bash
bun install
bun run build
bun run fmt:check
bun run lint
bun run typecheck
```

Smoke-test the built binary directly:

```bash
echo '{"hello":"world"}' | node dist/index.js encode --hex
echo '{"hello":"world"}' | node dist/index.js encode | node dist/index.js decode --pretty
node dist/index.js bench --time-ms 200 --warmup-ms 50
```

## Commit Messages

We follow [Conventional Commits](https://www.conventionalcommits.org/).

Use this format:

```text
<type>[optional scope]: <description>

[optional body]

[optional footer(s)]
```

Common types include `feat`, `fix`, `docs`, `refactor`, `test`, `build`, `ci`, and `chore`.

Examples:

- `feat: add batch encode command`
- `fix: handle empty stdin gracefully`

After `bun install`, Husky runs Commitlint on each local commit. Pull requests are also checked in CI so every commit in the branch follows the same rules.

## Pull Requests

Use the pull request template and fill in every required section. PR bodies are validated in CI.

## Contribution Checklist

- `bun run build`, `bun run fmt:check`, and `bun run lint` pass locally
- Manual smoke tests pass for affected commands
- Documentation updated when the public CLI interface changes
- Commit messages follow Conventional Commits

By contributing to this repository, you agree that your contribution may be distributed under the MIT license used by the project.
