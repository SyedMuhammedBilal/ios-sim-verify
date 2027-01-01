import { randomBytes } from "node:crypto";
import { commandHelp, flagBool, flagString, helpText, parseArgs } from "./args.js";
import { runBoot } from "./commands/boot.js";
import { runCleanup } from "./commands/cleanup.js";
import { runDoctor } from "./commands/doctor.js";
import { runInit } from "./commands/init.js";
import { runList } from "./commands/list.js";
import { runLogs } from "./commands/logs.js";
import { runVerify } from "./commands/run.js";
import { runScreenshot } from "./commands/screenshot.js";
import { printError, printText } from "./output.js";
import { createNodeRunner } from "./runner.js";
import { CliError } from "./types.js";
import type { VerifyContext } from "./types.js";

export const VERSION = "0.1.0";

export function createDefaultContext(overrides?: Partial<VerifyContext>): VerifyContext {
  return {
    runner: overrides?.runner ?? createNodeRunner(),
    platform: overrides?.platform ?? process.platform,
    cwd: overrides?.cwd ?? process.cwd(),
    env: overrides?.env ?? process.env,
    io: overrides?.io ?? {
      stdout: (text) => {
        process.stdout.write(text);
      },
      stderr: (text) => {
        process.stderr.write(text);
      },
    },
    now: overrides?.now ?? (() => new Date()),
    randomId: overrides?.randomId ?? (() => randomBytes(3).toString("hex")),
  };
}

export async function main(argv: string[], overrides?: Partial<VerifyContext>): Promise<number> {
  const ctx = createDefaultContext(overrides);

  try {
    const parsed = parseArgs(argv);

    if (parsed.version && !parsed.command) {
      printText(ctx, VERSION);
      return 0;
    }

    if (parsed.help && parsed.command) {
      printText(ctx, commandHelp(parsed.command));
      return 0;
    }

    if (parsed.help || parsed.command === null) {
      printText(ctx, helpText());
      return parsed.help || parsed.version ? 0 : 1;
    }

    const json = flagBool(parsed.flags, "json");
    const device = flagString(parsed.flags, "device");

    switch (parsed.command) {
      case "doctor":
        return await runDoctor(ctx, json);
      case "list":
        return await runList(ctx, {
          booted: flagBool(parsed.flags, "booted"),
          runtime: flagString(parsed.flags, "runtime"),
          json,
        });
      case "boot":
        return await runBoot(ctx, device, json);
      case "screenshot":
        return await runScreenshot(ctx, {
          device,
          out: flagString(parsed.flags, "out"),
          json,
        });
      case "logs":
        return await runLogs(ctx, {
          device,
          bundleId: flagString(parsed.flags, "bundle-id"),
          processName: flagString(parsed.flags, "process"),
          last: flagString(parsed.flags, "last"),
          out: flagString(parsed.flags, "out"),
          json,
        });
      case "run":
        return await runVerify(ctx, {
          device,
          app: flagString(parsed.flags, "app"),
          bundleId: flagString(parsed.flags, "bundle-id"),
          url: flagString(parsed.flags, "url"),
          flow: flagString(parsed.flags, "flow"),
          evidenceDir: flagString(parsed.flags, "evidence-dir"),
          name: flagString(parsed.flags, "name"),
          json,
        });
      case "init":
        return await runInit(ctx, {
          dir: flagString(parsed.flags, "dir"),
          appName: flagString(parsed.flags, "app-name"),
          bundleId: flagString(parsed.flags, "bundle-id"),
          device,
          force: flagBool(parsed.flags, "force"),
        });
      case "cleanup":
        return await runCleanup(ctx, {
          device,
          shutdown: flagBool(parsed.flags, "shutdown"),
          workDir: flagString(parsed.flags, "work-dir"),
          json,
        });
    }
  } catch (error) {
    if (error instanceof CliError) {
      printError(ctx, error.message);
      return error.exitCode;
    }
    printError(ctx, error instanceof Error ? error.message : String(error));
    return 1;
  }
}
