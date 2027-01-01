import { join } from "node:path";
import { combinedOutput } from "../runner.js";
import { bootDevice } from "./boot.js";
import { captureLogs } from "./logs.js";
import { captureScreenshot } from "./screenshot.js";
import { ensureDir, resolveFrom, writeText } from "../fsutil.js";
import { CliError } from "../types.js";
import type { VerifyContext } from "../types.js";
import { printJson, printText } from "../output.js";

export interface RunOptions {
  device?: string;
  app?: string;
  bundleId?: string;
  url?: string;
  flow?: string;
  evidenceDir?: string;
  name?: string;
  json: boolean;
}

export interface RunReport {
  ok: boolean;
  name: string;
  runId: string;
  evidenceDir: string;
  device: {
    name: string;
    udid: string;
    runtime: string;
    state: string;
  };
  app: string | null;
  bundleId: string | null;
  url: string | null;
  flow: string | null;
  screenshot: string;
  logs: string;
  summary: string;
  steps: Array<{ id: string; ok: boolean; detail: string }>;
}

export async function runVerify(ctx: VerifyContext, options: RunOptions): Promise<number> {
  const steps: RunReport["steps"] = [];
  const runId = makeRunId(ctx);
  const evidenceDir = resolveFrom(
    ctx.cwd,
    options.evidenceDir ?? join("/tmp", "ios-sim-verify-evidence", runId),
  );
  await ensureDir(evidenceDir);

  const booted = await bootDevice(ctx, options.device);
  steps.push({
    id: "boot",
    ok: true,
    detail: `${booted.device.name} (${booted.device.udid})`,
  });

  if (options.app) {
    const appPath = resolveFrom(ctx.cwd, options.app);
    const install = await ctx.runner.run("xcrun", ["simctl", "install", booted.device.udid, appPath]);
    if (install.code !== 0) {
      throw new CliError(`Failed to install ${appPath}: ${combinedOutput(install)}`);
    }
    steps.push({ id: "install", ok: true, detail: appPath });
  }

  if (options.bundleId) {
    const launch = await ctx.runner.run("xcrun", [
      "simctl",
      "launch",
      booted.device.udid,
      options.bundleId,
    ]);
    if (launch.code !== 0) {
      throw new CliError(`Failed to launch ${options.bundleId}: ${combinedOutput(launch)}`);
    }
    steps.push({ id: "launch", ok: true, detail: options.bundleId });
  }

  if (options.url) {
    const open = await ctx.runner.run("xcrun", ["simctl", "openurl", booted.device.udid, options.url]);
    if (open.code !== 0) {
      throw new CliError(`Failed to open ${options.url}: ${combinedOutput(open)}`);
    }
    steps.push({ id: "openurl", ok: true, detail: options.url });
  }

  if (options.flow) {
    const flowPath = resolveFrom(ctx.cwd, options.flow);
    const maestro = await ctx.runner.run("maestro", ["test", flowPath], { timeoutMs: 300_000 });
    if (maestro.code !== 0) {
      throw new CliError(`Maestro flow failed: ${combinedOutput(maestro)}`);
    }
    steps.push({ id: "maestro", ok: true, detail: flowPath });
  }

  const screenshotPath = join(evidenceDir, "screenshot.png");
  await captureScreenshot(ctx, booted.device.udid, screenshotPath);
  steps.push({ id: "screenshot", ok: true, detail: screenshotPath });

  const logs = await captureLogs(ctx, booted.device.udid, {
    bundleId: options.bundleId,
    last: "2m",
  });
  const logsPath = join(evidenceDir, "logs.txt");
  await writeText(logsPath, logs);
  steps.push({ id: "logs", ok: true, detail: logsPath });

  const report: RunReport = {
    ok: true,
    name: options.name ?? "ios-sim-verify",
    runId,
    evidenceDir,
    device: {
      name: booted.device.name,
      udid: booted.device.udid,
      runtime: booted.device.runtime,
      state: booted.device.state,
    },
    app: options.app ?? null,
    bundleId: options.bundleId ?? null,
    url: options.url ?? null,
    flow: options.flow ?? null,
    screenshot: screenshotPath,
    logs: logsPath,
    summary: join(evidenceDir, "summary.md"),
    steps,
  };

  await writeText(join(evidenceDir, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await writeText(report.summary, renderSummary(report));

  if (options.json) {
    printJson(ctx, report);
  } else {
    printText(
      ctx,
      [
        `Verification ${report.ok ? "passed" : "failed"}: ${report.name}`,
        `Evidence: ${evidenceDir}`,
        `Summary: ${report.summary}`,
      ].join("\n"),
    );
  }
  return 0;
}

export function renderSummary(report: RunReport): string {
  const rows = [
    ["Status", report.ok ? "pass" : "fail"],
    ["Device", `${report.device.name} (${report.device.runtime})`],
    ["UDID", report.device.udid],
    ["Bundle ID", report.bundleId ?? "—"],
    ["App", report.app ?? "—"],
    ["URL", report.url ?? "—"],
    ["Maestro flow", report.flow ?? "—"],
    ["Screenshot", report.screenshot],
    ["Logs", report.logs],
  ];

  const table = [
    "| Check | Result |",
    "| --- | --- |",
    ...rows.map(([check, result]) => `| ${check ?? ""} | ${escapeCell(result ?? "")} |`),
  ].join("\n");

  const steps = report.steps
    .map((step) => `- \`${step.id}\`: ${step.ok ? "ok" : "fail"} — ${step.detail}`)
    .join("\n");

  return `# iOS Simulator verification: ${report.name}

${table}

## Steps

${steps}

Evidence directory: \`${report.evidenceDir}\`
`;
}

function makeRunId(ctx: VerifyContext): string {
  const stamp = ctx.now().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
  return `${stamp}-${ctx.randomId()}`;
}

function escapeCell(value: string): string {
  return value.replace(/\|/g, "\\|");
}
