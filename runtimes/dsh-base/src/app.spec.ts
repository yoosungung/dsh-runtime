import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { createDshBaseApp } from "./app.js";
import { createDeployApiApp, MemoryMetaStore } from "../../../services/deploy-api/src/app.js";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import type { Server } from "node:http";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../..");

describe("dsh-base /invoke SSE", () => {
  let deployServer: Server;
  let poolServer: Server;
  let deployUrl: string;

  beforeAll(async () => {
    const store = new MemoryMetaStore();
    await store.insertSource({
      kind: "agent",
      name: "hello-agent",
      version: "1.0.0",
      runtime_pool: "agent:dsh",
      bundle_uri: "file:///fixtures/hello-pack",
      checksum: "sha256:fixture",
      config: { hello: { greeting: "Pool" } },
      user_meta_template: {},
      retired: false,
    });

    deployServer = createDeployApiApp(store);
    await new Promise<void>((r) => deployServer.listen(0, r));
    const dAddr = deployServer.address();
    if (!dAddr || typeof dAddr === "string") throw new Error("no port");
    deployUrl = `http://127.0.0.1:${dAddr.port}`;

    poolServer = createDshBaseApp({
      deployApiUrl: deployUrl,
      repoRoot,
      invokeRunner: join(repoRoot, "scripts/invoke-runner.mjs"),
    });
    await new Promise<void>((r) => poolServer.listen(0, r));
  });

  afterAll(async () => {
    await Promise.all([
      new Promise<void>((r, j) => deployServer.close((e) => (e ? j(e) : r()))),
      new Promise<void>((r, j) => poolServer.close((e) => (e ? j(e) : r()))),
    ]);
  });

  it("streams SSE for single turn invoke", async () => {
    const addr = poolServer.address();
    if (!addr || typeof addr === "string") throw new Error("no port");
    const poolUrl = `http://127.0.0.1:${addr.port}`;

    const res = await fetch(`${poolUrl}/invoke`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        agent: "hello-agent",
        version: "1.0.0",
        input: { message: "test" },
        session_id: "s1",
        principal: "user-1",
      }),
    });
    expect(res.status).toBe(200);
    const text = await res.text();
    expect(text).toContain("data:");
    expect(text).toContain("text");
  });
});
