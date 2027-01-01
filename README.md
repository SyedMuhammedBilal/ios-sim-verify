# ios-sim-verify

Verify native iOS, React Native, and Expo apps on Apple's iOS Simulator, then keep the screenshot, logs, and markdown proof.

Coding agents can launch an app, but they still need a scripted way to boot a simulator, drive a user path, and attach evidence to a pull request. `ios-sim-verify` is that loop: a zero-dependency TypeScript CLI plus an installable agent skill for Claude Code, Cursor, and Codex. The verification skill follows Lauren Tan's `create-verification-skill` pattern: Launch, Doctor, Drive, Evidence, Cleanup, and a feature map.

## Demo

![Terminal showing ios-sim-verify doctor, boot, screenshot, and init commands with their output on macOS](docs/assets/cli-demo.png)

![ios-sim-verify boot and screenshot terminal output beside the captured iOS 27.0 Simulator home screen](docs/assets/simulator-preview.png)

Captured on macOS using an iOS 27.0 Simulator and ios-sim-verify 0.1.0.

## Quickstart

Requires Node.js 20+. Simulator commands require macOS with Xcode.

```bash
npx @syedbielal/ios-sim-verify doctor
npx @syedbielal/ios-sim-verify list
npx @syedbielal/ios-sim-verify boot
npx @syedbielal/ios-sim-verify run --bundle-id com.example.app --name app-launch
```

Install the agent skill:

```bash
npx skills add SyedMuhammedBilal/ios-sim-verify
```

Scaffold a project-local skill inside an app repo:

```bash
npx @syedbielal/ios-sim-verify init --app-name "Harbor" --bundle-id com.harbor.app
```

## Commands

| Command | Purpose |
| --- | --- |
| `doctor [--json]` | Read-only preflight: OS, `simctl`, Xcode, runtimes, simulators, optional Maestro |
| `list [--booted] [--runtime <substring>] [--json]` | Available simulators as name, UDID, runtime, state |
| `boot [--device <name-or-udid>] [--json]` | Idempotent boot, then `simctl bootstatus -b` |
| `screenshot [--device <name-or-udid>] --out <path> [--json]` | PNG capture via `simctl io screenshot` |
| `logs [--device <name-or-udid>] [--bundle-id <id> \| --process <name>] [--last <duration>] [--out <path>] [--json]` | Recent simulator logs |
| `run [--device <name-or-udid>] [--app <path.app>] [--bundle-id <id>] [--url <deep-link>] [--flow <maestro.yaml>] [--evidence-dir <dir>] [--name <label>] [--json]` | End-to-end pass that writes `report.json` and `summary.md` |
| `init [--dir <repo-root>] [--app-name <name>] [--bundle-id <id>] [--device <name>] [--force]` | Scaffold `.cursor/skills/verify-ios/` |
| `cleanup [--device <name-or-udid>] [--shutdown] [--work-dir <dir>] [--json]` | Remove scratch files; never delete evidence |

`run` defaults `--evidence-dir` to `/tmp/ios-sim-verify-evidence/<run-id>`.

## PR proof example

Paste `summary.md` into a pull request comment:

```markdown
# iOS Simulator verification: app-launch

| Check | Result |
| --- | --- |
| Status | pass |
| Device | iPhone 16 (iOS 18.2) |
| UDID | AAAAAAAA-AAAA-AAAA-AAAA-AAAAAAAAAAAA |
| Bundle ID | com.example.app |
| Screenshot | /tmp/ios-sim-verify-evidence/<run-id>/screenshot.png |
| Logs | /tmp/ios-sim-verify-evidence/<run-id>/logs.txt |
```

## Agent skill

`SKILL.md` tells Claude Code, Cursor, and Codex how to run the CLI, capture evidence, and clean up without deleting proof.

```bash
npx skills add SyedMuhammedBilal/ios-sim-verify
```

## Development

```bash
npm install
npm run typecheck && npm run build && npm test
```

Tests inject a fake command runner, so `npm test` does not need a booted simulator.

## License

MIT
