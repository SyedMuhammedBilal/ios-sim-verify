import { combinedOutput } from "../runner.js";
import { bootDevice } from "./boot.js";
import { writeText, resolveFrom } from "../fsutil.js";
import { CliError } from "../types.js";
import type { VerifyContext } from "../types.js";
import { printJson, printText } from "../output.js";

export interface LogsOptions {
  device?: string;
  bundleId?: string;
  processName?: string;
  last?: string;
  out?: string;
  json: boolean;
}

export function buildLogPredicate(bundleId?: string, processName?: string): string | undefined {
  if (bundleId && processName) {
    throw new CliError("Pass either --bundle-id or --process, not both.");
  }
  if (processName) {
    return `process == "${escapePredicate(processName)}"`;
  }
  if (bundleId) {
    const id = escapePredicate(bundleId);
    return `subsystem CONTAINS "${id}" OR processImagePath CONTAINS "${id}"`;
  }
  return undefined;
}

export async function captureLogs(
  ctx: VerifyContext,
  udid: string,
  options: { bundleId?: string; processName?: string; last?: string },
): Promise<string> {
  const last = options.last ?? "2m";
  const args = ["simctl", "spawn", udid, "log", "show", "--last", last, "--style", "compact"];
  const predicate = buildLogPredicate(options.bundleId, options.processName);
  if (predicate) {
    args.push("--predicate", predicate);
  }
  const result = await ctx.runner.run("xcrun", args, { timeoutMs: 180_000 });
  if (result.code !== 0) {
    throw new CliError(`Log capture failed: ${combinedOutput(result)}`);
  }
  return result.stdout;
}

export async function runLogs(ctx: VerifyContext, options: LogsOptions): Promise<number> {
  const booted = await bootDevice(ctx, options.device);
  const logs = await captureLogs(ctx, booted.device.udid, {
    bundleId: options.bundleId,
    processName: options.processName,
    last: options.last,
  });

  let outPath: string | undefined;
  if (options.out) {
    outPath = resolveFrom(ctx.cwd, options.out);
    await writeText(outPath, logs);
  }

  if (options.json) {
    printJson(ctx, {
      udid: booted.device.udid,
      name: booted.device.name,
      last: options.last ?? "2m",
      path: outPath ?? null,
      logs,
    });
  } else if (outPath) {
    printText(ctx, `Wrote logs to ${outPath}`);
  } else {
    printText(ctx, logs);
  }
  return 0;
}

function escapePredicate(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}
