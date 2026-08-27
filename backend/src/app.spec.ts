import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { createBackendApp } from "./app.js";
import { mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import type { Server } from "node:http";

describe("backend admin agents", () => {
  let server: Server;
  let baseUrl: string;
  const packsDir = mkdtempSync(join(tmpdir(), "dsh-packs-"));

  beforeAll(async () => {
    server = createBackendApp({ packsDir });
    await new Promise<void>((r) => server.listen(0, r));
    const addr = server.address();
    if (!addr || typeof addr === "string") throw new Error("no port");
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterAll(async () => {
    await new Promise<void>((r, j) => server.close((e) => (e ? j(e) : r())));
  });

  it("registers agent via POST /api/admin/agents", async () => {
    const res = await fetch(`${baseUrl}/api/admin/agents`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: "demo",
        version: "0.1.0",
        base_cordis_yml: "- id: hello\n  name: ./plugins/hello.js\n",
        config: { hello: { greeting: "Admin" } },
      }),
    });
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.source.name).toBe("demo");
    expect(body.source.bundle_uri).toContain("file://");
  });
});
