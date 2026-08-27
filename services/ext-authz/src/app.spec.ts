import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { createExtAuthzApp } from "./app.js";
import { createDeployApiApp, MemoryMetaStore } from "../../deploy-api/src/app.js";
import { createAuthApp } from "../../auth/src/app.js";
import { signJwt } from "@dsh/common";
import type { Server } from "node:http";

describe("ext-authz", () => {
  let authServer: Server;
  let deployServer: Server;
  let extServer: Server;
  let extUrl: string;

  beforeAll(async () => {
    const store = new MemoryMetaStore();
    await store.insertSource({
      kind: "agent",
      name: "hello-agent",
      version: "1.0.0",
      runtime_pool: "agent:dsh",
      bundle_uri: "file:///x",
      checksum: "c",
      config: {},
      user_meta_template: {},
      retired: false,
    });

    authServer = createAuthApp("secret");
    deployServer = createDeployApiApp(store);
    await new Promise<void>((r) => authServer.listen(0, r));
    await new Promise<void>((r) => deployServer.listen(0, r));
    const dAddr = deployServer.address();
    if (!dAddr || typeof dAddr === "string") throw new Error("no port");

    extServer = createExtAuthzApp({
      jwtSecret: "secret",
      authUrl: "http://localhost",
      deployApiUrl: `http://127.0.0.1:${dAddr.port}`,
      poolAddr: "127.0.0.1:8080",
    });
    await new Promise<void>((r) => extServer.listen(0, r));
    const eAddr = extServer.address();
    if (!eAddr || typeof eAddr === "string") throw new Error("no port");
    extUrl = `http://127.0.0.1:${eAddr.port}`;
  });

  afterAll(async () => {
    await Promise.all([
      new Promise<void>((r, j) => authServer.close((e) => (e ? j(e) : r()))),
      new Promise<void>((r, j) => deployServer.close((e) => (e ? j(e) : r()))),
      new Promise<void>((r, j) => extServer.close((e) => (e ? j(e) : r()))),
    ]);
  });

  it("injects x-pod-addr and x-resolve", async () => {
    const token = signJwt(
      { sub: "u1", access: ["agent:hello-agent"], exp: Math.floor(Date.now() / 1000) + 3600 },
      "secret",
    );
    const res = await fetch(`${extUrl}/check`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "x-runtime-agent": "hello-agent",
        "x-runtime-version": "1.0.0",
      },
    });
    expect(res.status).toBe(200);
    expect(res.headers.get("x-pod-addr")).toBe("127.0.0.1:8080");
    expect(res.headers.get("x-resolve")).toBeTruthy();
  });
});
