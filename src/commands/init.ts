import { join } from "node:path";
import { pathExists, resolveFrom, writeText } from "../fsutil.js";
import { CliError } from "../types.js";
import type { VerifyContext } from "../types.js";
import { printText } from "../output.js";

export interface InitOptions {
  dir?: string;
  appName?: string;
  bundleId?: string;
  device?: string;
  force: boolean;
}

export const INIT_FILES = [
  ".cursor/skills/verify-ios/SKILL.md",
  ".cursor/skills/verify-ios/features/README.md",
  ".cursor/skills/verify-ios/features/app-launch.md",
] as const;

export async function runInit(ctx: VerifyContext, options: InitOptions): Promise<number> {
  const root = resolveFrom(ctx.cwd, options.dir ?? ".");
  const appName = options.appName ?? "iOS App";
  const bundleId = options.bundleId ?? "com.example.app";
  const device = options.device ?? "iPhone 16";

  const targets = INIT_FILES.map((relative) => join(root, relative));
  if (!options.force) {
    const existing: string[] = [];
    for (const target of targets) {
      if (await pathExists(target)) {
        existing.push(target);
      }
    }
    if (existing.length > 0) {
      throw new CliError(
        `Refusing to overwrite existing files:\n${existing.map((path) => `  ${path}`).join("\n")}\nRe-run with --force to replace them.`,
      );
    }
  }

  await writeText(targets[0] ?? "", renderSkill(appName, bundleId, device));
  await writeText(targets[1] ?? "", renderFeaturesReadme(appName, bundleId, device));
  await writeText(targets[2] ?? "", renderAppLaunch(appName, bundleId, device));

  printText(
    ctx,
    [
      `Scaffolded verify-ios skill in ${root}`,
      ...INIT_FILES.map((relative) => `  ${relative}`),
    ].join("\n"),
  );
  return 0;
}

export function renderSkill(appName: string, bundleId: string, device: string): string {
  return `---
name: verify-ios
description: Verify ${appName} on the iOS Simulator. Use when you need to boot a simulator, launch ${bundleId}, drive a user path, capture screenshot and log evidence, and clean up without deleting proof.
---

# Verify ${appName} on iOS Simulator

This skill drives ${appName} (\`${bundleId}\`) the way a user does, then stores proof. Read it cold: follow the commands literally. Prefer \`npx @syedbielal/ios-sim-verify\`.

## Launch

1. Confirm the host can run a simulator:

\`\`\`bash
npx @syedbielal/ios-sim-verify doctor --json
\`\`\`

2. Boot the target device (idempotent):

\`\`\`bash
npx @syedbielal/ios-sim-verify boot --device "${device}" --json
\`\`\`

Ready means \`boot\` exits 0 and \`state\` is \`Booted\`. If the app is a React Native or Expo project, start Metro with the repo's documented command before launch.

3. Install and launch when a built \`.app\` is available:

\`\`\`bash
npx @syedbielal/ios-sim-verify run --device "${device}" --app <path-to.app> --bundle-id ${bundleId} --name app-launch --json
\`\`\`

Teardown is \`cleanup\`. Leave evidence on disk.

## Doctor

Run this first whenever anything looks off:

\`\`\`bash
npx @syedbielal/ios-sim-verify doctor --json
npx @syedbielal/ios-sim-verify list --booted --json
\`\`\`

Do not drive the app if \`doctor\` exits 1. Fix the reported OS, Xcode, runtime, or simulator gap, then retry.

## Drive

Read [features/README.md](features/README.md), then the matching feature file. Start with [features/app-launch.md](features/app-launch.md).

- Use \`ios-sim-verify run\` for boot + launch + screenshot + logs.
- Use Maestro \`--flow\` when a YAML flow exists.
- Prefer accessibility labels and visible text over coordinates.
- Exercise the real user path. Do not skip launch and assert from a unit test.

## Evidence

Each \`run\` writes \`report.json\`, \`summary.md\`, \`screenshot.png\`, and \`logs.txt\` under \`--evidence-dir\` (default \`/tmp/ios-sim-verify-evidence/<run-id>\`).

Proof standards:

- Capture the action and the resulting screen, not only a final screenshot.
- Keep \`summary.md\` for the PR comment.
- Record the feature ID and the command that produced each artifact.
- If a path is unreachable, report the command and the unmet precondition.

## Cleanup

\`\`\`bash
npx @syedbielal/ios-sim-verify cleanup --work-dir /tmp/ios-sim-verify-work --json
\`\`\`

Pass \`--shutdown\` only when this run booted the simulator and the user wants it stopped. Cleanup removes scratch files. It never deletes evidence directories.

## Helpers

\`npx @syedbielal/ios-sim-verify --help\` lists every command. Re-scaffold this skill with \`npx @syedbielal/ios-sim-verify init --force\` only when the user asks to replace it.
`;
}

export function renderFeaturesReadme(appName: string, bundleId: string, device: string): string {
  return `# ${appName} verification map

This directory is the maintained source for verifying the user-facing behavior of ${appName} on the iOS Simulator. Read the index before driving the app, then use the matching feature file as the recipe.

## Baseline preconditions

- Host is macOS with Xcode. \`npx @syedbielal/ios-sim-verify doctor --json\` exits 0.
- Target simulator is \`${device}\` or the newest available iPhone.
- Bundle ID is \`${bundleId}\`.
- A simulator build of the app is installed, or \`--app\` points at a \`.app\` bundle.

## Driving conventions

- Start every recipe from a booted simulator unless its preconditions say otherwise.
- Prefer \`ios-sim-verify\` commands over raw \`simctl\` unless a feature file says otherwise.
- Treat every command as literal.
- Restore app state after a mutation. Do not remove proof artifacts during cleanup.

## Proof and skip reporting

- Capture the user action and the resulting state, not only the final screen.
- Proof includes \`screenshot.png\`, \`logs.txt\`, \`report.json\`, and \`summary.md\`.
- Report an unreachable path with the attempted command and the unmet precondition.
- Do not report a skipped entry point as verified through a different path.

## Feature entry contract

Each feature file starts with an H1 title and one paragraph describing the user-visible behavior. It then uses exactly four H2 sections in this order.

1. \`Sub-features\` lists short IDs with one line for each behavior.
2. \`How to get to it (user POV)\` lists every user entry point.
3. \`Driving it with ios-sim-verify\` starts with \`Preconditions:\` and uses labeled bullets that pair each user action with an exact command and observable result.
4. \`Gotchas\` lists traps that can waste or invalidate a verification run.

## Features

- [Launch the app](./app-launch.md) covers cold boot, install, launch, screenshot, and log evidence.
`;
}

export function renderAppLaunch(appName: string, bundleId: string, device: string): string {
  return `# Launch the app

Launch lets a user open ${appName} on the iOS Simulator from a cold or warm start and see the first interactive screen.

## Sub-features

- \`launch-boot\` boots \`${device}\` or reuses a booted simulator.
- \`launch-install\` installs a built \`.app\` when one is provided.
- \`launch-open\` starts \`${bundleId}\` and shows the first screen.
- \`launch-proof\` stores screenshot, logs, and a markdown summary.

## How to get to it (user POV)

- Tap the ${appName} icon on the simulator Home Screen.
- Open a deep link that the app registers, if the change under test is a URL entry point.

## Driving it with ios-sim-verify

Preconditions:

- \`npx @syedbielal/ios-sim-verify doctor --json\` exits 0.
- The simulator build of ${appName} is available as a \`.app\` or already installed.

- **Check the toolchain.** Run \`npx @syedbielal/ios-sim-verify doctor --json\`. Exit code \`0\` and \`"ok": true\`.
- **Boot.** Run \`npx @syedbielal/ios-sim-verify boot --device "${device}" --json\`. The reported \`state\` is \`Booted\`.
- **Launch and capture.** Run \`npx @syedbielal/ios-sim-verify run --device "${device}" --bundle-id ${bundleId} --name app-launch --json\`. Exit code \`0\`. \`report.json\` and \`summary.md\` exist in the evidence directory.
- **Confirm the screen.** Open \`screenshot.png\` from the evidence directory. The first ${appName} screen is visible, not the Home Screen.
- **Confirm logs.** Open \`logs.txt\`. The capture is non-empty or the report still records the log path.

## Gotchas

- \`boot\` is idempotent. A second boot of an already-booted device is success.
- A screenshot of the Home Screen is not launch proof. The app UI must be visible.
- Cleanup must not delete the evidence directory.
- If Metro is required for React Native or Expo, start it before \`run\` or the app will launch into a redbox.
`;
}
