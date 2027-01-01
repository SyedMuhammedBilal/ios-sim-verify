import type { VerifyContext } from "./types.js";

export function printJson(ctx: VerifyContext, value: unknown): void {
  ctx.io.stdout(`${JSON.stringify(value, null, 2)}\n`);
}

export function printText(ctx: VerifyContext, text: string): void {
  ctx.io.stdout(text.endsWith("\n") ? text : `${text}\n`);
}

export function printError(ctx: VerifyContext, text: string): void {
  ctx.io.stderr(text.endsWith("\n") ? text : `${text}\n`);
}

export function pad(value: string, width: number): string {
  return value.length >= width ? value : `${value}${" ".repeat(width - value.length)}`;
}
