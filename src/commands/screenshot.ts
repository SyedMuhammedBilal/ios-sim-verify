import { dirname } from "node:path";
import { combinedOutput } from "../runner.js";
import { bootDevice } from "./boot.js";
import { ensureDir, resolveFrom } from "../fsutil.js";
import { CliError } from "../types.js";
import type { VerifyContext } from "../types.js";
import { printJson, printText } from "../output.js";

export async function captureScreenshot(
  ctx: VerifyContext,
  udid: string,
  outPath: string,
): Promise<string> {
  const absolute = resolveFrom(ctx.cwd, outPath);
  await ensureDir(dirname(absolute));
  const result = await ctx.runner.run("xcrun", ["simctl", "io", udid, "screenshot", absolute]);
  if (result.code !== 0) {
    throw new CliError(`Screenshot failed: ${combinedOutput(result)}`);
  }
  return absolute;
}

export async function runScreenshot(
  ctx: VerifyContext,
  options: { device?: string; out?: string; json: boolean },
): Promise<number> {
  if (!options.out) {
    throw new CliError("screenshot requires --out <path>.");
  }
  const booted = await bootDevice(ctx, options.device);
  const path = await captureScreenshot(ctx, booted.device.udid, options.out);
  if (options.json) {
    printJson(ctx, {
      path,
      udid: booted.device.udid,
      name: booted.device.name,
    });
  } else {
    printText(ctx, `Wrote screenshot to ${path}`);
  }
  return 0;
}
