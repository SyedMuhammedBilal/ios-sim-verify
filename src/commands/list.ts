import { listAvailableDevices, requireMac } from "../simctl.js";
import type { SimulatorDevice, VerifyContext } from "../types.js";
import { pad, printJson, printText } from "../output.js";

export interface ListOptions {
  booted: boolean;
  runtime?: string;
  json: boolean;
}

export async function runList(ctx: VerifyContext, options: ListOptions): Promise<number> {
  requireMac(ctx.platform);
  let devices = await listAvailableDevices(ctx.runner);
  if (options.booted) {
    devices = devices.filter((device) => device.state === "Booted");
  }
  if (options.runtime) {
    const needle = options.runtime.toLowerCase();
    devices = devices.filter(
      (device) =>
        device.runtime.toLowerCase().includes(needle) ||
        device.runtimeId.toLowerCase().includes(needle),
    );
  }

  if (options.json) {
    printJson(ctx, { devices: devices.map(publicDevice) });
    return 0;
  }

  if (devices.length === 0) {
    printText(ctx, "No matching simulators.");
    return 0;
  }

  const nameWidth = Math.max(4, ...devices.map((device) => device.name.length));
  const runtimeWidth = Math.max(7, ...devices.map((device) => device.runtime.length));
  const stateWidth = Math.max(5, ...devices.map((device) => device.state.length));
  const header = `${pad("NAME", nameWidth)}  ${pad("UDID", 36)}  ${pad("RUNTIME", runtimeWidth)}  STATE`;
  const rows = devices.map(
    (device) =>
      `${pad(device.name, nameWidth)}  ${pad(device.udid, 36)}  ${pad(device.runtime, runtimeWidth)}  ${pad(device.state, stateWidth)}`.trimEnd(),
  );
  printText(ctx, [header, ...rows].join("\n"));
  return 0;
}

function publicDevice(device: SimulatorDevice): Pick<SimulatorDevice, "name" | "udid" | "runtime" | "state"> {
  return {
    name: device.name,
    udid: device.udid,
    runtime: device.runtime,
    state: device.state,
  };
}
