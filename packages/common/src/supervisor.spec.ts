import { describe, it, expect } from "vitest";
import { CordisSupervisor } from "./supervisor.js";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../..");

describe("CordisSupervisor", () => {
  it("captures stderr on crash", async () => {
    const sup = new CordisSupervisor({
      cwd: repoRoot,
      command: process.execPath,
      args: ["-e", "console.error('fail-loud'); process.exit(1)"],
    });
    sup.start();
    const result = await sup.wait();
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain("fail-loud");
  });
});
