import { describe, it, expect } from "vitest";
import { deepMerge, mergePluginConfigs } from "./merge.js";
import { applyRuntimeConfigPatch, parseCordisRows } from "./materializer.js";
import { verifyJwt, signJwt } from "./jwt.js";
import { validatePatchList } from "./validator.js";

describe("@dsh/common", () => {
  it("deepMerge prefers override", () => {
    expect(deepMerge({ a: { x: 1 } }, { a: { y: 2 } })).toEqual({ a: { x: 1, y: 2 } });
  });

  it("mergePluginConfigs applies L2 then L3 user wins", () => {
    const rows = [{ id: "hello", config: { greeting: "Base" } }];
    const l2 = { hello: { greeting: "Source" } };
    const l3 = { hello: { greeting: "User" } };
    const merged = mergePluginConfigs(rows, l2, l3);
    expect(merged[0].config?.greeting).toBe("User");
  });

  it("applyRuntimeConfigPatch via resolve response", () => {
    const rows = parseCordisRows("- id: hello\n  config:\n    greeting: Hi\n");
    const patched = applyRuntimeConfigPatch(rows, {
      source: {
        kind: "agent",
        name: "demo",
        version: "1",
        runtime_pool: "agent:dsh",
        bundle_uri: "s3://x",
        checksum: "abc",
        config: { hello: { greeting: "L2" } },
      },
      user: { config: { hello: { extra: true } }, secrets_ref: null },
    });
    expect(patched[0].config).toEqual({ greeting: "L2", extra: true });
  });

  it("jwt sign and verify", () => {
    const secret = "test-secret";
    const token = signJwt(
      { sub: "u1", access: ["agent:demo"], exp: Math.floor(Date.now() / 1000) + 3600 },
      secret,
    );
    const payload = verifyJwt(token, secret);
    expect(payload?.sub).toBe("u1");
  });

  it("validatePatchList catches duplicate ids", () => {
    const issues = validatePatchList([
      { id: "a" },
      { id: "a" },
    ]);
    expect(issues.length).toBeGreaterThan(0);
  });
});
