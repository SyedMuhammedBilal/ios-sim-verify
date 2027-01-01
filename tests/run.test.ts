import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, it } from "node:test";
import { createMockRunner, runCli, simulatorHandler, tempDir, writeFakePng } from "./helpers.js";

describe("run", () => {
  it("writes report.json and summary.md evidence", async () => {
    const evidenceDir = await tempDir("ios-sim-verify-evidence-");
    const runner = createMockRunner(async (command, args) => {
      const result = simulatorHandler({ maestro: true })(command, args);
      if (command === "xcrun" && args[1] === "io" && args[3] === "screenshot" && args[4]) {
        await writeFakePng(args[4]);
      }
      return result;
    });

    const result = await runCli(
      [
        "run",
        "--bundle-id",
        "com.example.app",
        "--name",
        "launch-proof",
        "--evidence-dir",
        evidenceDir,
        "--json",
      ],
      { runner, platform: "darwin" },
    );

    assert.equal(result.code, 0, result.stderr);
    const report = JSON.parse(await readFile(join(evidenceDir, "report.json"), "utf8")) as {
      ok: boolean;
      name: string;
      bundleId: string;
      screenshot: string;
    };
    const summary = await readFile(join(evidenceDir, "summary.md"), "utf8");
    const logs = await readFile(join(evidenceDir, "logs.txt"), "utf8");

    assert.equal(report.ok, true);
    assert.equal(report.name, "launch-proof");
    assert.equal(report.bundleId, "com.example.app");
    assert.match(summary, /\| Check \| Result \|/);
    assert.match(summary, /launch-proof/);
    assert.match(logs, /Simulator log line/);
    assert.ok(runner.calls.some((call) => call.args[1] === "launch"));
    assert.ok(runner.calls.some((call) => call.args[1] === "io"));
  });

  it("installs an app and runs a Maestro flow when asked", async () => {
    const evidenceDir = await tempDir("ios-sim-verify-evidence-");
    const runner = createMockRunner(async (command, args) => {
      const result = simulatorHandler({ maestro: true })(command, args);
      if (command === "xcrun" && args[1] === "io" && args[4]) {
        await writeFakePng(args[4]);
      }
      return result;
    });

    const result = await runCli(
      [
        "run",
        "--app",
        "/tmp/Demo.app",
        "--bundle-id",
        "com.example.app",
        "--flow",
        "flows/login.yaml",
        "--evidence-dir",
        evidenceDir,
      ],
      { runner, platform: "darwin", cwd: "/tmp" },
    );

    assert.equal(result.code, 0, result.stderr);
    assert.ok(runner.calls.some((call) => call.args[1] === "install"));
    assert.ok(runner.calls.some((call) => call.command === "maestro" && call.args[0] === "test"));
  });
});
