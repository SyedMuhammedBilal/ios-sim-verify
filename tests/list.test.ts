import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { BOOTED_DEVICES_JSON, createMockRunner, runCli, simulatorHandler } from "./helpers.js";

describe("list", () => {
  it("prints sorted JSON rows", async () => {
    const runner = createMockRunner(simulatorHandler());
    const result = await runCli(["list", "--json"], { runner, platform: "darwin" });
    assert.equal(result.code, 0);
    const payload = JSON.parse(result.stdout) as { devices: Array<{ name: string; runtime: string; udid: string; state: string }> };
    assert.ok(payload.devices.length >= 3);
    assert.equal(payload.devices[0]?.runtime, "iOS 18.2");
    assert.ok(payload.devices.every((device) => device.name && device.udid && device.runtime && device.state));
  });

  it("filters booted devices and runtime substrings", async () => {
    const runner = createMockRunner(simulatorHandler({ devicesJson: BOOTED_DEVICES_JSON }));
    const booted = await runCli(["list", "--booted", "--json"], { runner, platform: "darwin" });
    const bootedPayload = JSON.parse(booted.stdout) as { devices: Array<{ name: string; state: string }> };
    assert.equal(bootedPayload.devices.length, 1);
    assert.equal(bootedPayload.devices[0]?.name, "iPhone 16");

    const runtime = await runCli(["list", "--runtime", "17.5", "--json"], {
      runner: createMockRunner(simulatorHandler()),
      platform: "darwin",
    });
    const runtimePayload = JSON.parse(runtime.stdout) as { devices: Array<{ name: string }> };
    assert.deepEqual(runtimePayload.devices.map((device) => device.name), ["iPhone 15"]);
  });

  it("refuses to list simulators on Linux", async () => {
    const result = await runCli(["list"], { platform: "linux", runner: createMockRunner(simulatorHandler()) });
    assert.equal(result.code, 1);
    assert.match(result.stderr, /requires macOS/);
  });
});
