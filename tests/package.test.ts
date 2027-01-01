import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

describe("package contract", () => {
  it("publishes the expected name, bin, files allowlist, and zero runtime dependencies", async () => {
    const pkg = JSON.parse(await readFile(join(repoRoot, "package.json"), "utf8")) as {
      name: string;
      version: string;
      type: string;
      bin: Record<string, string>;
      files: string[];
      engines: { node: string };
      dependencies?: Record<string, string>;
    };
    assert.equal(pkg.name, "@syedbielal/ios-sim-verify");
    assert.equal(pkg.version, "0.1.0");
    assert.equal(pkg.type, "module");
    assert.equal(pkg.bin["ios-sim-verify"], "dist/cli.js");
    assert.deepEqual(pkg.files, ["dist", "skills", "README.md", "LICENSE"]);
    assert.equal(pkg.engines.node, ">=20");
    assert.equal(pkg.dependencies, undefined);
  });
});
