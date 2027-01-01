import { spawn } from "node:child_process";
import type { CommandResult, CommandRunner, RunOptions } from "./types.js";

const DEFAULT_TIMEOUT_MS = 120_000;

export function createNodeRunner(): CommandRunner {
  return {
    run(command: string, args: string[], options?: RunOptions): Promise<CommandResult> {
      return new Promise((resolve) => {
        const child = spawn(command, args, {
          cwd: options?.cwd,
          env: options?.env,
          stdio: ["ignore", "pipe", "pipe"],
        });

        let stdout = "";
        let stderr = "";
        let settled = false;

        const finish = (result: CommandResult): void => {
          if (settled) {
            return;
          }
          settled = true;
          if (timer) {
            clearTimeout(timer);
          }
          resolve(result);
        };

        const timeoutMs = options?.timeoutMs ?? DEFAULT_TIMEOUT_MS;
        const timer = setTimeout(() => {
          child.kill("SIGTERM");
          finish({
            code: 124,
            stdout,
            stderr: stderr || `Command timed out after ${timeoutMs}ms: ${command} ${args.join(" ")}`,
          });
        }, timeoutMs);

        child.stdout?.on("data", (chunk: Buffer | string) => {
          stdout += chunk.toString();
        });
        child.stderr?.on("data", (chunk: Buffer | string) => {
          stderr += chunk.toString();
        });
        child.on("error", (error: NodeJS.ErrnoException) => {
          const missing = error.code === "ENOENT";
          finish({
            code: missing ? 127 : 1,
            stdout,
            stderr: missing ? `${command}: command not found` : error.message,
          });
        });
        child.on("close", (code) => {
          finish({
            code: code ?? 1,
            stdout,
            stderr,
          });
        });
      });
    },
  };
}

export function combinedOutput(result: Pick<CommandResult, "stdout" | "stderr">): string {
  return `${result.stdout}\n${result.stderr}`.trim();
}
