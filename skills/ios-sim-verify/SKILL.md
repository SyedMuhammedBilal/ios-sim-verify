---
name: ios-sim-verify
description: Verify native iOS, React Native, and Expo apps on Apple's iOS Simulator. Use when you need to boot a simulator, launch a bundle ID or deep link, run an optional Maestro flow, capture screenshot and log evidence, write a PR-ready summary, or scaffold a project-local verify-ios skill.
---

# ios-sim-verify

Use this skill to prove iOS Simulator behavior with the `ios-sim-verify` CLI. Prefer `npx @syedbielal/ios-sim-verify`. Simulator commands require macOS and Xcode. `init` and scratch `cleanup` also run on Linux.

## When to use

- The user asks to verify an iOS, React Native, or Expo change on a simulator.
- You need a screenshot, logs, and a markdown proof table for a pull request.
- A repo has no project-local verification skill yet.

## Setup

```bash
npx @syedbielal/ios-sim-verify doctor --json
npx skills add SyedMuhammedBilal/ios-sim-verify
```

If `doctor` exits 1, stop and report the failed check. Do not invent simulator results on Linux.

## Launch

```bash
npx @syedbielal/ios-sim-verify boot --device "iPhone 16" --json
```

Ready means exit code 0 and `"state": "Booted"`. `boot` is idempotent.

For React Native or Expo, start Metro with the repo's documented command before launching the app.

## Doctor

```bash
npx @syedbielal/ios-sim-verify doctor --json
npx @syedbielal/ios-sim-verify list --booted --json
```

Run doctor first whenever a later command fails.

## Drive

```bash
npx @syedbielal/ios-sim-verify run \
  --device "iPhone 16" \
  --app /path/to/App.app \
  --bundle-id com.example.app \
  --name app-launch \
  --json
```

Optional flags: `--url` for a deep link, `--flow` for a Maestro YAML file, `--evidence-dir` for a stable proof folder.

If the repo already has `.cursor/skills/verify-ios/SKILL.md`, follow that skill and its feature map instead of improvising a path.

To create that project-local skill:

```bash
npx @syedbielal/ios-sim-verify init --app-name "App" --bundle-id com.example.app
```

`init` refuses to overwrite existing files unless `--force` is passed.

## Evidence

`run` writes `report.json`, `summary.md`, `screenshot.png`, and `logs.txt`. Paste `summary.md` into the PR comment. Keep the evidence directory after cleanup.

Standalone captures:

```bash
npx @syedbielal/ios-sim-verify screenshot --out /tmp/shot.png
npx @syedbielal/ios-sim-verify logs --bundle-id com.example.app --last 2m --out /tmp/sim.log
```

## Cleanup

```bash
npx @syedbielal/ios-sim-verify cleanup --work-dir /tmp/ios-sim-verify-work --json
```

Pass `--shutdown` only when this run should stop the simulator. Cleanup never deletes evidence directories.
