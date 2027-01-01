import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseArgs } from "../src/args.js";
import { CliError } from "../src/types.js";

describe("parseArgs", () => {
  it("parses a command and boolean flags", () => {
    const parsed = parseArgs(["list", "--booted", "--json"]);
    assert.equal(parsed.command, "list");
    assert.equal(parsed.flags.booted, true);
    assert.equal(parsed.flags.json, true);
  });

  it("parses value flags in both --flag value and --flag=value forms", () => {
    const spaced = parseArgs(["boot", "--device", "iPhone 16"]);
    const inline = parseArgs(["boot", "--device=iPhone 16"]);
    assert.equal(spaced.flags.device, "iPhone 16");
    assert.equal(inline.flags.device, "iPhone 16");
  });

  it("parses --help and --version without a command", () => {
    assert.equal(parseArgs(["--help"]).help, true);
    assert.equal(parseArgs(["-v"]).version, true);
  });

  it("rejects unknown commands and flags", () => {
    assert.throws(() => parseArgs(["explode"]), CliError);
    assert.throws(() => parseArgs(["list", "--wat"]), CliError);
    assert.throws(() => parseArgs(["screenshot", "--out"]), CliError);
  });
});
