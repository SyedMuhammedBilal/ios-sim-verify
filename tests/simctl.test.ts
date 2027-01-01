import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseDevicesJson, parseRuntimesJson, prettyRuntime, resolveDevice } from "../src/simctl.js";
import { BOOTED_DEVICES_JSON, DEVICES_JSON, IPHONE_15, IPHONE_16, RUNTIMES_JSON } from "./helpers.js";

describe("simctl JSON parsing", () => {
  it("pretty-prints runtime identifiers", () => {
    assert.equal(prettyRuntime("com.apple.CoreSimulator.SimRuntime.iOS-18-2"), "iOS 18.2");
  });

  it("parses available devices into sorted rows", () => {
    const devices = parseDevicesJson(DEVICES_JSON);
    assert.equal(devices[0]?.name, "iPad Pro 13-inch (M4)");
    assert.equal(devices[0]?.runtime, "iOS 18.2");
    assert.ok(devices.some((device) => device.udid === IPHONE_16 && device.state === "Shutdown"));
    assert.ok(devices.some((device) => device.name === "iPhone 15" && device.runtime === "iOS 17.5"));
  });

  it("parses runtimes", () => {
    const runtimes = parseRuntimesJson(RUNTIMES_JSON);
    assert.equal(runtimes.length, 2);
    assert.equal(runtimes[0]?.name, "iOS 18.2");
  });

  it("resolves the newest available iPhone when nothing is booted", () => {
    const device = resolveDevice(parseDevicesJson(DEVICES_JSON), undefined);
    assert.equal(device.udid, IPHONE_16);
  });

  it("prefers an already-booted iPhone", () => {
    const device = resolveDevice(parseDevicesJson(BOOTED_DEVICES_JSON), undefined);
    assert.equal(device.udid, IPHONE_16);
    assert.equal(device.state, "Booted");
  });

  it("resolves by name or UDID", () => {
    const devices = parseDevicesJson(DEVICES_JSON);
    assert.equal(resolveDevice(devices, "iPhone 15").udid, IPHONE_15);
    assert.equal(resolveDevice(devices, IPHONE_16).name, "iPhone 16");
  });
});
