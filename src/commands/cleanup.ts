import { homedir } from "node:os";
import { resolve } from "node:path";
import { combinedOutput } from "../runner.js";
import { isAlreadyShutdownError, listAvailableDevices, resolveDevice } from "../simctl.js";
import { pathExists, readText, removeDir, resolveFrom } from "../fsutil.js";
import { CliError } from "../types.js";
import type { VerifyContext } from "../types.js";
import { printJson, printText } from "../output.js";

export interface CleanupOptions {
  device?: string;
  shutdown: boolean;
  workDir?: string;
  json: boolean;
}

export async function runCleanup(ctx: VerifyContext, options: CleanupOptions): Promise<number> {
  const removed: string[] = [];
  let shutdown: { udid: string; name: string; alreadyShutdown: boolean } | null = null;

  if (options.workDir) {
    const workDir = resolveFrom(ctx.cwd, options.workDir);
    await assertSafeWorkDir(workDir);
    if (await pathExists(workDir)) {
      await removeDir(workDir);
      removed.push(workDir);
    }
  }

  if (options.shutdown) {
    if (ctx.platform !== "darwin") {
      throw new CliError(
        `Cannot shut down a simulator on ${ctx.platform}. iOS Simulator shutdown requires macOS.`,
      );
    }
    const devices = await listAvailableDevices(ctx.runner);
    const device = resolveDevice(devices, options.device);
    const alreadyShutdown = device.state !== "Booted";
    if (!alreadyShutdown) {
      const result = await ctx.runner.run("xcrun", ["simctl", "shutdown", device.udid]);
      if (result.code !== 0 && !isAlreadyShutdownError(result)) {
        throw new CliError(`Failed to shut down ${device.name}: ${combinedOutput(result)}`);
      }
    }
    shutdown = { udid: device.udid, name: device.name, alreadyShutdown };
  }

  const payload = { removed, shutdown };
  if (options.json) {
    printJson(ctx, payload);
  } else {
    const lines = [
      removed.length > 0 ? `Removed scratch: ${removed.join(", ")}` : "No scratch directory removed.",
    ];
    if (shutdown) {
      lines.push(
        shutdown.alreadyShutdown
          ? `Simulator already shut down: ${shutdown.name}`
          : `Shut down simulator: ${shutdown.name}`,
      );
    }
    printText(ctx, lines.join("\n"));
  }
  return 0;
}

export async function assertSafeWorkDir(workDir: string): Promise<void> {
  const resolved = resolve(workDir);
  const forbidden = new Set(["/", resolve(homedir()), "/tmp", "/var", "/private/tmp"]);
  if (forbidden.has(resolved)) {
    throw new CliError(`Refusing to delete unsafe work directory: ${resolved}`);
  }
  if (resolved.includes("ios-sim-verify-evidence")) {
    throw new CliError(
      `Refusing to delete evidence directory ${resolved}. Cleanup never removes proof artifacts.`,
    );
  }
  if (await pathExists(resolve(resolved, "report.json")) && await pathExists(resolve(resolved, "summary.md"))) {
    throw new CliError(
      `Refusing to delete ${resolved} because it looks like an evidence directory (report.json + summary.md).`,
    );
  }
  if (await pathExists(resolve(resolved, "summary.md"))) {
    const summary = await readText(resolve(resolved, "summary.md"));
    if (summary.includes("iOS Simulator verification")) {
      throw new CliError(
        `Refusing to delete ${resolved} because it contains a verification summary.`,
      );
    }
  }
}
