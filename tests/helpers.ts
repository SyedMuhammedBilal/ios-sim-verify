import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { main } from "../src/main.js";
import type { CommandResult, CommandRunner, VerifyContext } from "../src/types.js";

export const IPHONE_16 = "AAAAAAAA-AAAA-AAAA-AAAA-AAAAAAAAAAAA";
export const IPHONE_15 = "BBBBBBBB-BBBB-BBBB-BBBB-BBBBBBBBBBBB";
export const IPAD = "CCCCCCCC-CCCC-CCCC-CCCC-CCCCCCCCCCCC";

export const DEVICES_JSON = JSON.stringify({
  devices: {
    "com.apple.CoreSimulator.SimRuntime.iOS-17-5": [
      {
        name: "iPhone 15",
        udid: IPHONE_15,
        state: "Shutdown",
        isAvailable: true,
      },
    ],
    "com.apple.CoreSimulator.SimRuntime.iOS-18-2": [
      {
        name: "iPhone 16",
        udid: IPHONE_16,
        state: "Shutdown",
        isAvailable: true,
      },
      {
        name: "iPad Pro 13-inch (M4)",
        udid: IPAD,
        state: "Shutdown",
        isAvailable: true,
      },
    ],
    "com.apple.CoreSimulator.SimRuntime.tvOS-18-2": [
      {
        name: "Apple TV",
        udid: "DDDDDDDD-DDDD-DDDD-DDDD-DDDDDDDDDDDD",
        state: "Shutdown",
        isAvailable: true,
      },
    ],
  },
});

export const BOOTED_DEVICES_JSON = JSON.stringify({
  devices: {
    "com.apple.CoreSimulator.SimRuntime.iOS-18-2": [
      {
        name: "iPhone 16",
        udid: IPHONE_16,
        state: "Booted",
        isAvailable: true,
      },
      {
        name: "iPhone 15",
        udid: IPHONE_15,
        state: "Shutdown",
        isAvailable: true,
      },
    ],
  },
});

export const RUNTIMES_JSON = JSON.stringify({
  runtimes: [
    {
      name: "iOS 18.2",
      identifier: "com.apple.CoreSimulator.SimRuntime.iOS-18-2",
      version: "18.2",
      platform: "iOS",
      isAvailable: true,
    },
    {
      name: "iOS 17.5",
      identifier: "com.apple.CoreSimulator.SimRuntime.iOS-17-5",
      version: "17.5",
      platform: "iOS",
      isAvailable: true,
    },
  ],
});

export interface RecordedCall {
  command: string;
  args: string[];
}

export interface MockRunner extends CommandRunner {
  calls: RecordedCall[];
}

export function createMockRunner(
  handler: (command: string, args: string[]) => CommandResult | Promise<CommandResult>,
): MockRunner {
  const calls: RecordedCall[] = [];
  return {
    calls,
    async run(command, args) {
      calls.push({ command, args: [...args] });
      return handler(command, args);
    },
  };
}

export function ok(stdout = "", stderr = ""): CommandResult {
  return { code: 0, stdout, stderr };
}

export function fail(stderr: string, code = 1, stdout = ""): CommandResult {
  return { code, stdout, stderr };
}

export function simulatorHandler(options?: {
  devicesJson?: string;
  bootAlready?: boolean;
  xcodeMissing?: boolean;
  simctlMissing?: boolean;
  maestro?: boolean;
}): (command: string, args: string[]) => CommandResult {
  const devicesJson = options?.devicesJson ?? DEVICES_JSON;
  return (command, args) => {
    if (command === "xcrun" && args[0] === "--find" && args[1] === "simctl") {
      return options?.simctlMissing ? fail("xcrun: error: unable to find utility \"simctl\"", 72) : ok("/usr/bin/simctl\n");
    }
    if (command === "xcodebuild" && args[0] === "-version") {
      return options?.xcodeMissing ? fail("xcode-select: error: tool 'xcodebuild' requires Xcode", 1) : ok("Xcode 16.2\nBuild version 16C5032a\n");
    }
    if (command === "maestro" && args[0] === "--version") {
      return options?.maestro === false ? fail("maestro: command not found", 127) : ok("1.39.0\n");
    }
    if (command === "maestro" && args[0] === "test") {
      return ok("Flow passed\n");
    }
    if (command === "xcrun" && args[0] === "simctl" && args[1] === "list" && args[2] === "devices") {
      return ok(devicesJson);
    }
    if (command === "xcrun" && args[0] === "simctl" && args[1] === "list" && args[2] === "runtimes") {
      return ok(RUNTIMES_JSON);
    }
    if (command === "xcrun" && args[0] === "simctl" && args[1] === "boot") {
      if (options?.bootAlready) {
        return fail("Unable to boot device in current state: Booted", 405);
      }
      return ok();
    }
    if (command === "xcrun" && args[0] === "simctl" && args[1] === "bootstatus") {
      return ok("Device already booted, nothing to do.\n");
    }
    if (command === "xcrun" && args[0] === "simctl" && args[1] === "shutdown") {
      return ok();
    }
    if (command === "xcrun" && args[0] === "simctl" && args[1] === "install") {
      return ok();
    }
    if (command === "xcrun" && args[0] === "simctl" && args[1] === "launch") {
      return ok(`${args[3]}: 1234\n`);
    }
    if (command === "xcrun" && args[0] === "simctl" && args[1] === "openurl") {
      return ok();
    }
    if (command === "xcrun" && args[0] === "simctl" && args[1] === "io" && args[3] === "screenshot") {
      return ok(`Wrote screenshot to ${args[4]}\n`);
    }
    if (command === "xcrun" && args[0] === "simctl" && args[1] === "spawn") {
      return ok("Simulator log line\n");
    }
    return fail(`unexpected command: ${command} ${args.join(" ")}`);
  };
}

export interface CapturedIo {
  stdout: string;
  stderr: string;
}

export function createCapture(): { io: VerifyContext["io"]; captured: CapturedIo } {
  const captured: CapturedIo = { stdout: "", stderr: "" };
  return {
    captured,
    io: {
      stdout: (text) => {
        captured.stdout += text;
      },
      stderr: (text) => {
        captured.stderr += text;
      },
    },
  };
}

export async function runCli(
  argv: string[],
  options?: {
    runner?: CommandRunner;
    platform?: NodeJS.Platform;
    cwd?: string;
  },
): Promise<{ code: number; stdout: string; stderr: string }> {
  const { io, captured } = createCapture();
  const code = await main(argv, {
    runner: options?.runner,
    platform: options?.platform,
    cwd: options?.cwd,
    io,
    now: () => new Date("2027-01-01T18:30:00.000Z"),
    randomId: () => "abc123",
  });
  return { code, stdout: captured.stdout, stderr: captured.stderr };
}

export async function tempDir(prefix = "ios-sim-verify-"): Promise<string> {
  return mkdtemp(join(tmpdir(), prefix));
}

export async function writeFakePng(path: string): Promise<void> {
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    "base64",
  );
  await writeFile(path, png);
}
