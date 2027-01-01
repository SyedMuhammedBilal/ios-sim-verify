import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, it } from "node:test";
import { runCli, tempDir } from "./helpers.js";

describe("init", () => {
  it("scaffolds the verify-ios skill and feature map", async () => {
    const dir = await tempDir("ios-sim-verify-init-");
    const result = await runCli(
      ["init", "--dir", dir, "--app-name", "Harbor", "--bundle-id", "com.harbor.app", "--device", "iPhone 16"],
      { platform: "linux", cwd: dir },
    );
    assert.equal(result.code, 0, result.stderr);

    const skill = await readFile(join(dir, ".cursor/skills/verify-ios/SKILL.md"), "utf8");
    const readme = await readFile(join(dir, ".cursor/skills/verify-ios/features/README.md"), "utf8");
    const launch = await readFile(join(dir, ".cursor/skills/verify-ios/features/app-launch.md"), "utf8");

    assert.match(skill, /^---\nname: verify-ios/m);
    assert.match(skill, /## Launch/);
    assert.match(skill, /## Doctor/);
    assert.match(skill, /## Drive/);
    assert.match(skill, /## Evidence/);
    assert.match(skill, /## Cleanup/);
    assert.match(skill, /com.harbor.app/);
    assert.match(readme, /Launch the app/);
    assert.match(launch, /## Sub-features/);
    assert.match(launch, /## How to get to it \(user POV\)/);
    assert.match(launch, /## Driving it with ios-sim-verify/);
    assert.match(launch, /## Gotchas/);
  });

  it("refuses to overwrite existing files unless --force is passed", async () => {
    const dir = await tempDir("ios-sim-verify-init-");
    const first = await runCli(["init", "--dir", dir], { cwd: dir });
    assert.equal(first.code, 0, first.stderr);

    const second = await runCli(["init", "--dir", dir], { cwd: dir });
    assert.equal(second.code, 1);
    assert.match(second.stderr, /Refusing to overwrite/);

    const forced = await runCli(["init", "--dir", dir, "--app-name", "Renamed", "--force"], { cwd: dir });
    assert.equal(forced.code, 0, forced.stderr);
    const skill = await readFile(join(dir, ".cursor/skills/verify-ios/SKILL.md"), "utf8");
    assert.match(skill, /Renamed/);
  });
});
