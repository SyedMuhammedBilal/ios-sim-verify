import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createMockRunner, runCli, simulatorHandler } from "./helpers.js";

describe("doctor", () => {
  it("exits 0 on a ready macOS toolchain", async () => {
    const runner = createMockRunner(simulatorHandler({ maestro: true }));
    const result = await runCli(["doctor", "--json"], { runner, platform: "darwin" });
    assert.equal(result.code, 0);
    const report = JSON.parse(result.stdout) as { ok: boolean; checks: Array<{ id: string; ok: boolean }> };
    assert.equal(report.ok, true);
    assert.equal(report.checks.find((check) => check.id === "os")?.ok, true);
    assert.equal(report.checks.find((check) => check.id === "xcode")?.ok, true);
  });

  it("exits 1 when Xcode is missing", async () => {
    const runner = createMockRunner(simulatorHandler({ xcodeMissing: true }));
    const result = await runCli(["doctor", "--json"], { runner, platform: "darwin" });
    assert.equal(result.code, 1);
    const report = JSON.parse(result.stdout) as { ok: boolean; checks: Array<{ id: string; ok: boolean; detail: string }> };
    assert.equal(report.ok, false);
    const xcode = report.checks.find((check) => check.id === "xcode");
    assert.equal(xcode?.ok, false);
    assert.match(xcode?.detail ?? "", /Xcode/);
  });

  it("exits 1 on Linux with an actionable message", async () => {
    const runner = createMockRunner(() => {
      throw new Error("doctor on Linux must not invoke simulator tools");
    });
    const result = await runCli(["doctor", "--json"], { runner, platform: "linux" });
    assert.equal(result.code, 1);
    const report = JSON.parse(result.stdout) as { ok: boolean; checks: Array<{ detail: string }> };
    assert.equal(report.ok, false);
    assert.match(report.checks[0]?.detail ?? "", /requires macOS/);
    assert.equal(runner.calls.length, 0);
  });

  it("treats missing Maestro as optional", async () => {
    const runner = createMockRunner(simulatorHandler({ maestro: false }));
    const result = await runCli(["doctor", "--json"], { runner, platform: "darwin" });
    assert.equal(result.code, 0);
    const report = JSON.parse(result.stdout) as { ok: boolean; checks: Array<{ id: string; optional?: boolean; ok: boolean }> };
    assert.equal(report.ok, true);
    const maestro = report.checks.find((check) => check.id === "maestro");
    assert.equal(maestro?.optional, true);
    assert.equal(maestro?.ok, false);
  });
});
