import { describe, it, expect, beforeEach, vi } from "vitest";
import { Context } from "@deepseek-ai/cordis";
import { apply, Config, disposeHooks, resolveGreeting } from "./index.js";

describe("hello plugin", () => {
  beforeEach(() => {
    disposeHooks.clear();
  });

  it("apply registers dispose hook", () => {
    const ctx = new Context();
    apply(ctx, { greeting: "Hi" });
    expect(disposeHooks.size).toBe(1);
    for (const hook of [...disposeHooks]) hook();
    expect(disposeHooks.size).toBe(0);
  });

  it("Config schema validates and applies defaults", () => {
    const result = Config({ greeting: "Test" });
    expect(result.greeting).toBe("Test");
    const defaulted = Config({});
    expect(defaulted.greeting).toBe("Hello");
  });

  it("resolveGreeting uses process.env fallback (!!js analogue)", () => {
    vi.stubEnv("HELLO_GREETING", "FromEnv");
    expect(resolveGreeting({ greeting: "Ignored" })).toBe("FromEnv");
    vi.unstubAllEnvs();
    expect(resolveGreeting({ greeting: "Yaml" })).toBe("Yaml");
  });
});
