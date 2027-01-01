import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { createMockRunner, runCli, simulatorHandler } from "./helpers.js";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const cli = join(repoRoot, "dist", "cli.js");

function spawnCli(args: string[]): { status: number | null; stdout: string; stderr: string } {
  const result = spawnSync(process.execPath, [cli, ...args], { encoding: "utf8" });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

describe("CLI binary", () => {
  it("ships a node shebang", async () => {
    const source = await readFile(cli, "utf8");
    assert.equal(source.startsWith("#!/usr/bin/env node"), true);
  });

  it("prints help and version", () => {
    const help = spawnCli(["--help"]);
    assert.equal(help.status, 0);
    assert.match(help.stdout, /ios-sim-verify/);
    assert.match(help.stdout, /doctor/);

    const version = spawnCli(["--version"]);
    assert.equal(version.status, 0);
    assert.equal(version.stdout.trim(), "0.1.0");
  });

  it("exits 1 for doctor on this Linux host", { skip: process.platform === "darwin" }, () => {
    const result = spawnCli(["doctor", "--json"]);
    assert.equal(result.status, 1);
    const report = JSON.parse(result.stdout) as { ok: boolean; platform: string };
    assert.equal(report.ok, false);
    assert.equal(report.platform, "linux");
  });

  it("rejects unknown commands", () => {
    const result = spawnCli(["explode"]);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Unknown command/);
  });

  it("captures a screenshot through the injected runner", async () => {
    const runner = createMockRunner(simulatorHandler());
    const result = await runCli(["screenshot", "--out", "/tmp/ios-sim-verify-shot.png", "--json"], {
      runner,
      platform: "darwin",
    });
    assert.equal(result.code, 0, result.stderr);
    const payload = JSON.parse(result.stdout) as { path: string };
    assert.equal(payload.path, "/tmp/ios-sim-verify-shot.png");
  });

  it("writes logs to --out", async () => {
    const runner = createMockRunner(simulatorHandler());
    const result = await runCli(
      ["logs", "--bundle-id", "com.example.app", "--last", "1m", "--out", "/tmp/ios-sim-verify-logs.txt", "--json"],
      { runner, platform: "darwin" },
    );
    assert.equal(result.code, 0, result.stderr);
    const spawn = runner.calls.find((call) => call.args[1] === "spawn");
    assert.ok(spawn);
    assert.ok(spawn?.args.includes("--last"));
    assert.ok(spawn?.args.includes("1m"));
    assert.ok(spawn?.args.includes("--predicate"));
  });
});
