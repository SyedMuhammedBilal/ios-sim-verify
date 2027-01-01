import { combinedOutput } from "../runner.js";
import { listAvailableDevices, listRuntimes } from "../simctl.js";
import type { CheckResult, VerifyContext } from "../types.js";
import { printJson, printText } from "../output.js";

export interface DoctorReport {
  ok: boolean;
  platform: string;
  checks: CheckResult[];
}

export async function runDoctor(ctx: VerifyContext, json: boolean): Promise<number> {
  const checks: CheckResult[] = [];

  if (ctx.platform !== "darwin") {
    checks.push({
      id: "os",
      ok: false,
      detail: `iOS Simulator requires macOS. Current platform: ${ctx.platform}. Run this on a Mac with Xcode and an iOS Simulator runtime installed.`,
    });
    return finishDoctor(ctx, json, checks);
  }

  checks.push({ id: "os", ok: true, detail: "darwin" });

  const simctl = await ctx.runner.run("xcrun", ["--find", "simctl"]);
  if (simctl.code !== 0) {
    checks.push({
      id: "simctl",
      ok: false,
      detail: `xcrun simctl is unavailable. Install Xcode and run \`xcode-select --install\`. ${combinedOutput(simctl)}`.trim(),
    });
  } else {
    checks.push({
      id: "simctl",
      ok: true,
      detail: simctl.stdout.trim() || "xcrun simctl",
    });
  }

  const xcode = await ctx.runner.run("xcodebuild", ["-version"]);
  if (xcode.code !== 0) {
    checks.push({
      id: "xcode",
      ok: false,
      detail: `Xcode is unavailable. Install Xcode from the Mac App Store and run \`sudo xcode-select -s /Applications/Xcode.app\`. ${combinedOutput(xcode)}`.trim(),
    });
  } else {
    const versionLine = xcode.stdout.split("\n").find((line) => line.startsWith("Xcode ")) ?? xcode.stdout.trim();
    checks.push({ id: "xcode", ok: true, detail: versionLine });
  }

  if (simctl.code === 0) {
    try {
      const runtimes = (await listRuntimes(ctx.runner)).filter(
        (runtime) => runtime.isAvailable && (runtime.platform === "iOS" || runtime.name.startsWith("iOS")),
      );
      if (runtimes.length === 0) {
        checks.push({
          id: "runtimes",
          ok: false,
          detail: "No available iOS runtimes. In Xcode, open Settings → Platforms and install an iOS Simulator runtime.",
        });
      } else {
        checks.push({
          id: "runtimes",
          ok: true,
          detail: runtimes.map((runtime) => runtime.name).join(", "),
        });
      }
    } catch (error) {
      checks.push({
        id: "runtimes",
        ok: false,
        detail: error instanceof Error ? error.message : String(error),
      });
    }

    try {
      const devices = await listAvailableDevices(ctx.runner);
      const booted = devices.filter((device) => device.state === "Booted");
      if (devices.length === 0) {
        checks.push({
          id: "simulators",
          ok: false,
          detail: "No available simulators. Create one in Xcode → Window → Devices and Simulators.",
        });
      } else {
        checks.push({
          id: "simulators",
          ok: true,
          detail: `${devices.length} available, ${booted.length} booted`,
        });
      }
    } catch (error) {
      checks.push({
        id: "simulators",
        ok: false,
        detail: error instanceof Error ? error.message : String(error),
      });
    }
  } else {
    checks.push({
      id: "runtimes",
      ok: false,
      detail: "Skipped because xcrun simctl is unavailable.",
    });
    checks.push({
      id: "simulators",
      ok: false,
      detail: "Skipped because xcrun simctl is unavailable.",
    });
  }

  const maestro = await ctx.runner.run("maestro", ["--version"]);
  if (maestro.code !== 0) {
    checks.push({
      id: "maestro",
      ok: false,
      optional: true,
      detail: "Maestro CLI not found. Optional: install from https://maestro.mobile.dev for flow-driven verification.",
    });
  } else {
    checks.push({
      id: "maestro",
      ok: true,
      optional: true,
      detail: maestro.stdout.trim() || maestro.stderr.trim() || "maestro",
    });
  }

  return finishDoctor(ctx, json, checks);
}

function finishDoctor(ctx: VerifyContext, json: boolean, checks: CheckResult[]): number {
  const ok = checks.filter((check) => !check.optional).every((check) => check.ok);
  const report: DoctorReport = { ok, platform: ctx.platform, checks };

  if (json) {
    printJson(ctx, report);
  } else {
    const lines = [
      ok ? "iOS Simulator toolchain is ready." : "iOS Simulator toolchain is not ready.",
      ...checks.map((check) => {
        const mark = check.ok ? "ok" : check.optional ? "optional" : "fail";
        return `  [${mark}] ${check.id}: ${check.detail}`;
      }),
    ];
    printText(ctx, lines.join("\n"));
  }

  return ok ? 0 : 1;
}
