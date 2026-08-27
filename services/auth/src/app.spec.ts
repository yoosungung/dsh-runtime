import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { createAuthApp } from "./app.js";
import type { Server } from "node:http";

describe("auth service", () => {
  let server: Server;
  let baseUrl: string;

  beforeAll(async () => {
    server = createAuthApp("test-secret");
    await new Promise<void>((r) => server.listen(0, r));
    const addr = server.address();
    if (!addr || typeof addr === "string") throw new Error("no port");
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterAll(async () => {
    await new Promise<void>((r, j) => server.close((e) => (e ? j(e) : r())));
  });

  it("login and verify JWT with access[]", async () => {
    const login = await fetch(`${baseUrl}/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ username: "demo", password: "demo" }),
    });
    const { token, access } = await login.json();
    expect(access).toContain("agent:hello-agent");

    const verify = await fetch(`${baseUrl}/verify`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token }),
    });
    const body = await verify.json();
    expect(body.valid).toBe(true);
    expect(body.sub).toBe("demo");
  });
});
