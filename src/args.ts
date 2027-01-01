import { CliError } from "./types.js";

export const COMMANDS = [
  "doctor",
  "list",
  "boot",
  "screenshot",
  "logs",
  "run",
  "init",
  "cleanup",
] as const;

export type CommandName = (typeof COMMANDS)[number];

const BOOLEAN_FLAGS = new Set([
  "json",
  "booted",
  "force",
  "shutdown",
  "help",
  "version",
]);

const VALUE_FLAGS = new Set([
  "device",
  "runtime",
  "out",
  "bundle-id",
  "process",
  "last",
  "app",
  "url",
  "flow",
  "evidence-dir",
  "name",
  "dir",
  "app-name",
  "work-dir",
]);

export interface ParsedArgs {
  command: CommandName | null;
  flags: Record<string, string | boolean>;
  help: boolean;
  version: boolean;
}

export function parseArgs(argv: string[]): ParsedArgs {
  const flags: Record<string, string | boolean> = {};
  let command: CommandName | null = null;
  let help = false;
  let version = false;

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === undefined) {
      continue;
    }

    if (token === "-h" || token === "--help") {
      help = true;
      flags.help = true;
      continue;
    }
    if (token === "-v" || token === "--version") {
      version = true;
      flags.version = true;
      continue;
    }

    if (token.startsWith("--")) {
      const raw = token.slice(2);
      const eq = raw.indexOf("=");
      const name = eq === -1 ? raw : raw.slice(0, eq);
      const inline = eq === -1 ? undefined : raw.slice(eq + 1);

      if (BOOLEAN_FLAGS.has(name)) {
        if (inline !== undefined) {
          throw new CliError(`Flag --${name} does not take a value.`);
        }
        flags[name] = true;
        if (name === "help") {
          help = true;
        }
        if (name === "version") {
          version = true;
        }
        continue;
      }

      if (!VALUE_FLAGS.has(name)) {
        throw new CliError(`Unknown flag --${name}. Run ios-sim-verify --help.`);
      }

      const value = inline ?? argv[i + 1];
      if (value === undefined || value.startsWith("-")) {
        throw new CliError(`Flag --${name} requires a value.`);
      }
      if (inline === undefined) {
        i += 1;
      }
      flags[name] = value;
      continue;
    }

    if (token.startsWith("-")) {
      throw new CliError(`Unknown flag ${token}. Run ios-sim-verify --help.`);
    }

    if (command !== null) {
      throw new CliError(`Unexpected argument: ${token}`);
    }
    if (!isCommandName(token)) {
      throw new CliError(`Unknown command: ${token}. Run ios-sim-verify --help.`);
    }
    command = token;
  }

  return { command, flags, help, version };
}

export function flagString(flags: Record<string, string | boolean>, name: string): string | undefined {
  const value = flags[name];
  return typeof value === "string" ? value : undefined;
}

export function flagBool(flags: Record<string, string | boolean>, name: string): boolean {
  return flags[name] === true;
}

function isCommandName(value: string): value is CommandName {
  return (COMMANDS as readonly string[]).includes(value);
}

export function helpText(): string {
  return `ios-sim-verify — verify iOS, React Native, and Expo apps on the iOS Simulator

Usage:
  ios-sim-verify <command> [options]

Commands:
  doctor       Read-only preflight check of the simulator toolchain
  list         List available simulators
  boot         Boot a simulator idempotently and wait until it is ready
  screenshot   Capture a PNG screenshot
  logs         Capture recent simulator logs
  run          Boot, optionally install/launch, capture evidence, write a report
  init         Scaffold a project-local verify-ios skill
  cleanup      Remove scratch files and optionally shut down a simulator

Common options:
  --device <name-or-udid>   Target simulator
  --json                    Machine-readable output
  --help                    Show this help
  --version                 Show version

Run ios-sim-verify <command> --help for command details.
`;
}

export function commandHelp(command: CommandName): string {
  switch (command) {
    case "doctor":
      return "Usage: ios-sim-verify doctor [--json]\n";
    case "list":
      return "Usage: ios-sim-verify list [--booted] [--runtime <substring>] [--json]\n";
    case "boot":
      return "Usage: ios-sim-verify boot [--device <name-or-udid>] [--json]\n";
    case "screenshot":
      return "Usage: ios-sim-verify screenshot [--device <name-or-udid>] --out <path> [--json]\n";
    case "logs":
      return "Usage: ios-sim-verify logs [--device <name-or-udid>] [--bundle-id <id> | --process <name>] [--last <duration>] [--out <path>] [--json]\n";
    case "run":
      return "Usage: ios-sim-verify run [--device <name-or-udid>] [--app <path.app>] [--bundle-id <id>] [--url <deep-link>] [--flow <maestro.yaml>] [--evidence-dir <dir>] [--name <label>] [--json]\n";
    case "init":
      return "Usage: ios-sim-verify init [--dir <repo-root>] [--app-name <name>] [--bundle-id <id>] [--device <name>] [--force]\n";
    case "cleanup":
      return "Usage: ios-sim-verify cleanup [--device <name-or-udid>] [--shutdown] [--work-dir <dir>] [--json]\n";
  }
}
