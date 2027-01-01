import { CliError } from "./types.js";
import type { CommandRunner, RuntimeInfo, SimulatorDevice } from "./types.js";
import { combinedOutput } from "./runner.js";

interface SimctlDeviceJson {
  name?: string;
  udid?: string;
  state?: string;
  isAvailable?: boolean;
  availability?: string;
}

interface SimctlDevicesResponse {
  devices?: Record<string, SimctlDeviceJson[]>;
}

interface SimctlRuntimeJson {
  name?: string;
  identifier?: string;
  version?: string;
  platform?: string;
  isAvailable?: boolean;
}

interface SimctlRuntimesResponse {
  runtimes?: SimctlRuntimeJson[];
}

const UDID_RE = /^[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12}$/;

export function prettyRuntime(runtimeId: string): string {
  const match = runtimeId.match(/SimRuntime\.([A-Za-z]+)-([\d-]+)$/);
  if (!match || match[1] === undefined || match[2] === undefined) {
    return runtimeId;
  }
  return `${match[1]} ${match[2].replace(/-/g, ".")}`;
}

export function parseDevicesJson(raw: string): SimulatorDevice[] {
  let parsed: SimctlDevicesResponse;
  try {
    parsed = JSON.parse(raw) as SimctlDevicesResponse;
  } catch {
    throw new CliError("Failed to parse `xcrun simctl list devices available --json` output.");
  }

  const devices: SimulatorDevice[] = [];
  for (const [runtimeId, list] of Object.entries(parsed.devices ?? {})) {
    for (const device of list) {
      if (!device.name || !device.udid || !device.state) {
        continue;
      }
      const available = device.isAvailable ?? device.availability === "(available)";
      if (device.isAvailable === false) {
        continue;
      }
      devices.push({
        name: device.name,
        udid: device.udid,
        runtime: prettyRuntime(runtimeId),
        runtimeId,
        state: device.state,
        isAvailable: available !== false,
      });
    }
  }
  return sortDevices(devices);
}

export function parseRuntimesJson(raw: string): RuntimeInfo[] {
  let parsed: SimctlRuntimesResponse;
  try {
    parsed = JSON.parse(raw) as SimctlRuntimesResponse;
  } catch {
    throw new CliError("Failed to parse `xcrun simctl list runtimes --json` output.");
  }

  return (parsed.runtimes ?? [])
    .filter((runtime) => runtime.identifier && runtime.name)
    .map((runtime) => ({
      name: runtime.name ?? runtime.identifier ?? "",
      identifier: runtime.identifier ?? "",
      version: runtime.version ?? "",
      platform: runtime.platform ?? "",
      isAvailable: runtime.isAvailable !== false,
    }));
}

export function sortDevices(devices: SimulatorDevice[]): SimulatorDevice[] {
  return [...devices].sort((a, b) => {
    const ios = Number(isIosRuntime(b.runtime)) - Number(isIosRuntime(a.runtime));
    if (ios !== 0) {
      return ios;
    }
    const runtime = compareRuntime(b.runtime, a.runtime);
    if (runtime !== 0) {
      return runtime;
    }
    const name = a.name.localeCompare(b.name);
    if (name !== 0) {
      return name;
    }
    return a.udid.localeCompare(b.udid);
  });
}

export function compareRuntime(a: string, b: string): number {
  const av = versionParts(a);
  const bv = versionParts(b);
  const len = Math.max(av.length, bv.length);
  for (let i = 0; i < len; i += 1) {
    const diff = (av[i] ?? 0) - (bv[i] ?? 0);
    if (diff !== 0) {
      return diff;
    }
  }
  return a.localeCompare(b);
}

function versionParts(runtime: string): number[] {
  const match = runtime.match(/(\d+(?:\.\d+)*)/);
  if (!match || match[1] === undefined) {
    return [];
  }
  return match[1].split(".").map((part) => Number.parseInt(part, 10));
}

export function isIosRuntime(runtime: string): boolean {
  return runtime.startsWith("iOS ") || runtime.includes("SimRuntime.iOS-");
}

export function isIphone(device: SimulatorDevice): boolean {
  return device.name.toLowerCase().includes("iphone");
}

export async function listAvailableDevices(runner: CommandRunner): Promise<SimulatorDevice[]> {
  const result = await runner.run("xcrun", ["simctl", "list", "devices", "available", "--json"]);
  if (result.code !== 0) {
    throw new CliError(
      `xcrun simctl list devices failed: ${combinedOutput(result) || `exit ${result.code}`}`,
    );
  }
  return parseDevicesJson(result.stdout);
}

export async function listRuntimes(runner: CommandRunner): Promise<RuntimeInfo[]> {
  const result = await runner.run("xcrun", ["simctl", "list", "runtimes", "--json"]);
  if (result.code !== 0) {
    throw new CliError(
      `xcrun simctl list runtimes failed: ${combinedOutput(result) || `exit ${result.code}`}`,
    );
  }
  return parseRuntimesJson(result.stdout);
}

export function resolveDevice(
  devices: SimulatorDevice[],
  query: string | undefined,
  options?: { preferBooted?: boolean },
): SimulatorDevice {
  const pool = devices.filter((device) => device.isAvailable);
  if (pool.length === 0) {
    throw new CliError("No available iOS simulators found. Install an iOS runtime in Xcode.");
  }

  if (query) {
    const udidMatch = pool.find((device) => device.udid.toLowerCase() === query.toLowerCase());
    if (udidMatch) {
      return udidMatch;
    }
    if (UDID_RE.test(query)) {
      throw new CliError(`No available simulator with UDID ${query}.`);
    }

    const exact = pool.filter((device) => device.name.toLowerCase() === query.toLowerCase());
    const matches = exact.length > 0
      ? exact
      : pool.filter((device) => device.name.toLowerCase().includes(query.toLowerCase()));
    if (matches.length === 0) {
      throw new CliError(`No available simulator matching "${query}".`);
    }
    return pickPreferred(matches, options?.preferBooted !== false);
  }

  const booted = pool.filter((device) => device.state === "Booted");
  if (booted.length > 0) {
    const bootedIphones = booted.filter(isIphone);
    return pickPreferred(bootedIphones.length > 0 ? bootedIphones : booted, true);
  }

  const iphones = pool.filter((device) => isIphone(device) && isIosRuntime(device.runtime));
  if (iphones.length > 0) {
    return pickPreferred(iphones, false);
  }

  const ios = pool.filter((device) => isIosRuntime(device.runtime));
  return pickPreferred(ios.length > 0 ? ios : pool, false);
}

function pickPreferred(devices: SimulatorDevice[], preferBooted: boolean): SimulatorDevice {
  const ranked = sortDevices(devices);
  if (preferBooted) {
    const booted = ranked.find((device) => device.state === "Booted");
    if (booted) {
      return booted;
    }
  }
  const first = ranked[0];
  if (!first) {
    throw new CliError("No matching simulator found.");
  }
  return first;
}

export function isAlreadyBootedError(result: { stdout: string; stderr: string }): boolean {
  return combinedOutput(result).includes("Unable to boot device in current state: Booted");
}

export function isAlreadyShutdownError(result: { stdout: string; stderr: string }): boolean {
  const text = combinedOutput(result);
  return (
    text.includes("Unable to shutdown device in current state: Shutdown") ||
    text.includes("current state: Shutdown")
  );
}

export function requireMac(platform: NodeJS.Platform): void {
  if (platform !== "darwin") {
    throw new CliError(
      `iOS Simulator verification requires macOS with Xcode. Current platform: ${platform}. Run this command on a Mac, or use doctor --json for a structured preflight report.`,
    );
  }
}
