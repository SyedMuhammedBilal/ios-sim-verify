export interface CommandResult {
  code: number;
  stdout: string;
  stderr: string;
}

export interface RunOptions {
  cwd?: string;
  timeoutMs?: number;
  env?: NodeJS.ProcessEnv;
}

export interface CommandRunner {
  run(command: string, args: string[], options?: RunOptions): Promise<CommandResult>;
}

export interface SimulatorDevice {
  name: string;
  udid: string;
  runtime: string;
  runtimeId: string;
  state: string;
  isAvailable: boolean;
}

export interface RuntimeInfo {
  name: string;
  identifier: string;
  version: string;
  platform: string;
  isAvailable: boolean;
}

export interface VerifyIo {
  stdout: (text: string) => void;
  stderr: (text: string) => void;
}

export interface VerifyContext {
  runner: CommandRunner;
  platform: NodeJS.Platform;
  cwd: string;
  env: NodeJS.ProcessEnv;
  io: VerifyIo;
  now: () => Date;
  randomId: () => string;
}

export interface CheckResult {
  id: string;
  ok: boolean;
  optional?: boolean;
  detail: string;
}

export class CliError extends Error {
  readonly exitCode: number;

  constructor(message: string, exitCode = 1) {
    super(message);
    this.name = "CliError";
    this.exitCode = exitCode;
  }
}
