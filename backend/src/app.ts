import { createServer } from "node:http";
import { mkdirSync, writeFileSync, cpSync, mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import {
  MemoryMetaStore,
  compilePluginSources,
  parseCordisRows,
  validatePatchList,
  validateSiblingPatches,
} from "@dsh/common";

export interface BackendConfig {
  packsDir: string;
  store?: MemoryMetaStore;
}

async function readJson(req: import("node:http").IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  return JSON.parse(Buffer.concat(chunks).toString() || "{}");
}

export function createBackendApp(config: BackendConfig) {
  const store = config.store ?? new MemoryMetaStore();
  mkdirSync(config.packsDir, { recursive: true });

  return createServer(async (req, res) => {
    if (req.method === "POST" && req.url === "/api/admin/agents") {
      const body = (await readJson(req)) as {
        name?: string;
        version?: string;
        base_cordis_yml?: string;
        plugin_entries?: string[];
        config?: Record<string, unknown>;
      };

      if (!body.name || !body.version || !body.base_cordis_yml) {
        res.writeHead(400, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: "name, version, base_cordis_yml required" }));
        return;
      }

      const rows = parseCordisRows(body.base_cordis_yml);
      const issues = [
        ...validatePatchList(rows),
        ...validateSiblingPatches([]),
      ];
      if (issues.length) {
        res.writeHead(400, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: "validation failed", issues }));
        return;
      }

      const packDir = mkdtempSync(join(tmpdir(), "dsh-upload-"));
      writeFileSync(join(packDir, "base.cordis.yml"), body.base_cordis_yml);

      if (body.plugin_entries?.length) {
        const pluginsDir = join(packDir, "plugins-src");
        mkdirSync(pluginsDir, { recursive: true });
        const aot = compilePluginSources(pluginsDir, body.plugin_entries);
        mkdirSync(join(packDir, "plugins"), { recursive: true });
        for (const [rel, code] of Object.entries(aot.files)) {
          writeFileSync(join(packDir, rel), code);
        }
      }

      const destName = `${body.name}-${body.version}.pack`;
      const destPath = join(config.packsDir, destName);
      cpSync(packDir, destPath, { recursive: true });

      const source = await store.insertSource({
        kind: "agent",
        name: body.name,
        version: body.version,
        runtime_pool: "agent:dsh",
        bundle_uri: `file://${destPath}`,
        checksum: `sha256:${destName}`,
        config: body.config ?? {},
        user_meta_template: {},
        retired: false,
      });

      res.writeHead(201, { "content-type": "application/json" });
      res.end(JSON.stringify({ source }));
      return;
    }

    if (req.url === "/health") {
      res.writeHead(200).end("ok");
      return;
    }

    res.writeHead(404).end();
  });
}

export { MemoryMetaStore };
