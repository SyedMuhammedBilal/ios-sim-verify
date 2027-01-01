import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { BOOTED_DEVICES_JSON, IPHONE_16, createMockRunner, runCli, simulatorHandler } from "./helpers.js";

describe("boot", () => {
  it("boots a shutdown simulator and waits for bootstatus", async () => {
    const runner = createMockRunner(simulatorHandler());
    const result = await runCli(["boot", "--json"], { runner, platform: "darwin" });
    assert.equal(result.code, 0);
    const payload = JSON.parse(result.stdout) as { udid: string; alreadyBooted: boolean; state: string };
    assert.equal(payload.udid, IPHONE_16);
    assert.equal(payload.alreadyBooted, false);
    assert.equal(payload.state, "Booted");
    assert.ok(runner.calls.some((call) => call.args[1] === "boot" && call.args[2] === IPHONE_16));
    assert.ok(runner.calls.some((call) => call.args[1] === "bootstatus" && call.args[3] === "-b"));
  });

  it("treats an already-booted device as success", async () => {
    const runner = createMockRunner(
      simulatorHandler({ devicesJson: BOOTED_DEVICES_JSON, bootAlready: true }),
    );
    const result = await runCli(["boot", "--device", "iPhone 16", "--json"], { runner, platform: "darwin" });
    assert.equal(result.code, 0);
    const payload = JSON.parse(result.stdout) as { alreadyBooted: boolean };
    assert.equal(payload.alreadyBooted, true);
    assert.equal(runner.calls.some((call) => call.args[1] === "boot"), false);
    assert.ok(runner.calls.some((call) => call.args[1] === "bootstatus"));
  });

  it("ignores the simctl already-booted error if state raced", async () => {
    const runner = createMockRunner(simulatorHandler({ bootAlready: true }));
    const result = await runCli(["boot", "--json"], { runner, platform: "darwin" });
    assert.equal(result.code, 0);
  });
});
