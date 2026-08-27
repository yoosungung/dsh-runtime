import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { createDeployApiApp, MemoryMetaStore } from "./app.js";
import type { Server } from "node:http";

describe("deploy-api /v1/resolve", () => {
  let server: Server;
  let baseUrl: string;
  const store = new MemoryMetaStore();

  beforeAll(async () => {
    await store.insertSource({
      kind: "agent",
      name: "hello-agent",
      version: "1.0.0",
      runtime_pool: "agent:dsh",
      bundle_uri: "file:///packs/hello.zip",
      checksum: "sha256:abc",
      config: { hello: { greeting: "L2" } },
      user_meta_template: {},
      retired: false,
    });
    const sources = await store.listSources();
    await store.upsertUser({
      source_meta_id: sources[0].id,
      principal_id: "user-1",
      config: { hello: { greeting: "L3" } },
      secrets_ref: null,
    });

    server = createDeployApiApp(store);
    await new Promise<void>((resolve) => server.listen(0, resolve));
    const addr = server.address();
    if (!addr || typeof addr === "string") throw new Error("no port");
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  });

  it("returns source and user config separately without merging", async () => {
    const res = await fetch(
      `${baseUrl}/v1/resolve?kind=agent&name=hello-agent&version=1.0.0&principal=user-1`,
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.source.config).toEqual({ hello: { greeting: "L2" } });
    expect(body.user.config).toEqual({ hello: { greeting: "L3" } });
    expect(body.source.bundle_uri).toBe("file:///packs/hello.zip");
    expect(body.merged).toBeUndefined();
  });
});
