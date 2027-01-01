---
name: design-principles
description: Hard invariants and tradeoffs for ios-sim-verify. Read before changing simulator commands, evidence handling, or skill scaffolding.
---

# Design principles

## Invariants
- Simulator I/O goes through `src/runner.ts`. Tests inject a fake runner; they never require a booted device.
- `doctor` is read-only. It never boots, installs, or shuts down a simulator.
- `boot` is idempotent. "Unable to boot device in current state: Booted" is success.
- `cleanup` never deletes evidence directories or proof files (`report.json`, `summary.md`, screenshots, logs).
- `init` refuses to overwrite existing skill files unless `--force` is passed.
- Non-macOS hosts get a clear, actionable error. Do not pretend a simulator exists.
- Always `npx @syedbielal/ios-sim-verify`. Never bare `npx ios-sim-verify`.
- Zero runtime dependencies.

## Tradeoffs
- Prefer a clear error over a guessed device, path, or bundle ID.
- Maestro is optional for `doctor` and required only when `--flow` is passed.
- Evidence defaults under `/tmp/ios-sim-verify-evidence/<run-id>` so proof survives process exit.
- Keep the CLI small. Add a flag at its second real use.
