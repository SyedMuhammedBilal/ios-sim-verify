import { combinedOutput } from "../runner.js";
import {
  isAlreadyBootedError,
  listAvailableDevices,
  requireMac,
  resolveDevice,
} from "../simctl.js";
import { CliError } from "../types.js";
import type { SimulatorDevice, VerifyContext } from "../types.js";
import { printJson, printText } from "../output.js";

export interface BootResult {
  device: SimulatorDevice;
  alreadyBooted: boolean;
}

export async function bootDevice(ctx: VerifyContext, query?: string): Promise<BootResult> {
  requireMac(ctx.platform);
  const devices = await listAvailableDevices(ctx.runner);
  const device = resolveDevice(devices, query);
  const alreadyBooted = device.state === "Booted";

  if (!alreadyBooted) {
    const boot = await ctx.runner.run("xcrun", ["simctl", "boot", device.udid]);
    if (boot.code !== 0 && !isAlreadyBootedError(boot)) {
      throw new CliError(`Failed to boot ${device.name} (${device.udid}): ${combinedOutput(boot)}`);
    }
  }

  const status = await ctx.runner.run("xcrun", ["simctl", "bootstatus", device.udid, "-b"], {
    timeoutMs: 180_000,
  });
  if (status.code !== 0) {
    throw new CliError(
      `Simulator ${device.name} (${device.udid}) did not become ready: ${combinedOutput(status)}`,
    );
  }

  return {
    device: { ...device, state: "Booted" },
    alreadyBooted,
  };
}

export async function runBoot(ctx: VerifyContext, device: string | undefined, json: boolean): Promise<number> {
  const result = await bootDevice(ctx, device);
  if (json) {
    printJson(ctx, {
      udid: result.device.udid,
      name: result.device.name,
      runtime: result.device.runtime,
      state: result.device.state,
      alreadyBooted: result.alreadyBooted,
    });
  } else {
    const verb = result.alreadyBooted ? "Already booted" : "Booted";
    printText(ctx, `${verb}: ${result.device.name} (${result.device.udid}) ${result.device.runtime}`);
  }
  return 0;
}
