---
name: project-goals
description: Priority order and verification bars for ios-sim-verify.
---

# Project goals

## Priority order
1. Truthful verification: a passing report means the simulator commands actually ran.
2. Safe defaults: read-only doctor, idempotent boot, no evidence deletion, no skill overwrite without `--force`.
3. Linux-testable core: `npm test` passes without Xcode or a booted simulator.
4. Clear CLI output: actionable messages, stable exit codes, `--json` for agents.
5. More drive recipes and framework helpers.

## Bars
- Each command change has a unit or CLI test against the injected runner.
- `npm run typecheck`, `npm run build`, `npm test` pass.
- Prove it on the real artifact: run `node dist/cli.js --help` and, on macOS, `doctor` / `list`.
