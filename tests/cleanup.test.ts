import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, it } from "node:test";
import { pathExists } from "../src/fsutil.js";
import { BOOTED_DEVICES_JSON, IPHONE_16, createMockRunner, runCli, simulatorHandler, tempDir } from "./helpers.js";

describe("cleanup", () => {
  it("removes a scratch work directory", async () => {
    const workDir = await tempDir("ios-sim-verify-work-");
    await writeFile(join(workDir, "scratch.txt"), "tmp");
    const result = await runCli(["cleanup", "--work-dir", workDir, "--json"], { platform: "linux" });
    assert.equal(result.code, 0, result.stderr);
    assert.equal(await pathExists(workDir), false);
    const payload = JSON.parse(result.stdout) as { removed: string[] };
    assert.equal(payload.removed.length, 1);
  });

  it("never deletes an evidence directory", async () => {
    const evidenceDir = await tempDir("ios-sim-verify-evidence-");
    await writeFile(join(evidenceDir, "report.json"), "{}\n");
    await writeFile(join(evidenceDir, "summary.md"), "# iOS Simulator verification: demo\n");
    const result = await runCli(["cleanup", "--work-dir", evidenceDir], { platform: "linux" });
    assert.equal(result.code, 1);
    assert.match(result.stderr, /evidence|proof|verification summary/i);
    assert.equal(await pathExists(join(evidenceDir, "report.json")), true);
  });

  it("shuts down a booted simulator when --shutdown is passed", async () => {
    const runner = createMockRunner(simulatorHandler({ devicesJson: BOOTED_DEVICES_JSON }));
    const result = await runCli(["cleanup", "--shutdown", "--json"], { runner, platform: "darwin" });
    assert.equal(result.code, 0, result.stderr);
    assert.ok(runner.calls.some((call) => call.args[1] === "shutdown" && call.args[2] === IPHONE_16));
  });

  it("refuses to delete /tmp", async () => {
    await mkdir("/tmp", { recursive: true });
    const result = await runCli(["cleanup", "--work-dir", "/tmp"], { platform: "linux" });
    assert.equal(result.code, 1);
    assert.match(result.stderr, /unsafe/);
  });
});
