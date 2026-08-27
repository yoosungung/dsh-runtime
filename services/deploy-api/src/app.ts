import { createServer } from "node:http";
import type { MetaStore } from "@dsh/common";
import { MemoryMetaStore } from "@dsh/common";

export function createDeployApiApp(store: MetaStore = new MemoryMetaStore()) {
  return createServer(async (req, res) => {
    try {
      if (req.method === "GET" && req.url?.startsWith("/v1/resolve")) {
        const url = new URL(req.url, "http://localhost");
        const kind = url.searchParams.get("kind") ?? "agent";
        const name = url.searchParams.get("name");
        const version = url.searchParams.get("version");
        const principal = url.searchParams.get("principal") ?? "anonymous";
        if (!name || !version) {
          res.writeHead(400, { "content-type": "application/json" });
          res.end(JSON.stringify({ error: "name and version required" }));
          return;
        }
        const resolved = await store.resolve(kind, name, version, principal);
        if (!resolved) {
          res.writeHead(404, { "content-type": "application/json" });
          res.end(JSON.stringify({ error: "not found" }));
          return;
        }
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify(resolved));
        return;
      }

      if (req.method === "GET" && req.url === "/health") {
        res.writeHead(200).end("ok");
        return;
      }

      res.writeHead(404).end();
    } catch (err) {
      res.writeHead(500, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: String(err) }));
    }
  });
}

export { MemoryMetaStore, type MetaStore };
