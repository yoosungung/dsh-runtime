import { createServer } from "node:http";
import { join } from "node:path";
import { mkdtempSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import {
  CordisSupervisor,
  ManifestCache,
  MemorySessionStore,
  materializeManifest,
  type InvokePayload,
  type ResolveResponse,
} from "@dsh/common";

export interface DshBaseConfig {
  deployApiUrl: string;
  repoRoot: string;
  invokeRunner: string;
}

async function fetchResolve(
  deployApiUrl: string,
  payload: InvokePayload,
): Promise<ResolveResponse> {
  const url = `${deployApiUrl}/v1/resolve?kind=agent&name=${encodeURIComponent(payload.agent)}&version=${encodeURIComponent(payload.version)}&principal=${encodeURIComponent(payload.principal)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`resolve failed: ${res.status}`);
  return res.json() as Promise<ResolveResponse>;
}

function parseXResolve(header: string | undefined): ResolveResponse | null {
  if (!header) return null;
  try {
    return JSON.parse(Buffer.from(header, "base64").toString()) as ResolveResponse;
  } catch {
    return null;
  }
}

export function createDshBaseApp(config: DshBaseConfig) {
  const cache = new ManifestCache();
  const sessions = new MemorySessionStore();

  return createServer(async (req, res) => {
    if (req.url === "/health") {
      res.writeHead(200).end("ok");
      return;
    }

    if (req.method === "POST" && req.url === "/invoke") {
      const chunks: Buffer[] = [];
      for await (const c of req) chunks.push(c as Buffer);
      const payload = JSON.parse(Buffer.concat(chunks).toString()) as InvokePayload;

      let resolve = parseXResolve(req.headers["x-resolve"] as string | undefined);
      if (!resolve) {
        resolve = await fetchResolve(config.deployApiUrl, payload);
      }

      let materialized = cache.get(resolve.source.checksum);
      if (!materialized) {
        const packDir = join(config.repoRoot, "fixtures", "hello-pack");
        const targetDir = mkdtempSync(join(tmpdir(), "dsh-manifest-"));
        materialized = materializeManifest(packDir, targetDir, resolve);
        cache.set(resolve.source.checksum, materialized);
      }

      const sessionId = payload.session_id ?? `sess-${payload.principal}`;
      await sessions.pull(sessionId);

      res.writeHead(200, {
        "content-type": "text/event-stream",
        "cache-control": "no-cache",
        connection: "keep-alive",
      });

      const supervisor = new CordisSupervisor({
        cwd: config.repoRoot,
        command: process.execPath,
        args: [config.invokeRunner],
        env: { HELLO_GREETING: String(resolve.user.config?.hello ?? "") },
      });

      supervisor.start();
      supervisor.writeStdin(JSON.stringify(payload.input) + "\n");
      supervisor.endStdin();

      await new Promise<void>((resolveDone) => {
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          resolveDone();
        };
        supervisor.on("stdout", (text: string) => {
          res.write(text);
        });
        supervisor.on("exit", () => finish());
        setTimeout(finish, 3000);
      });

      await sessions.push(sessionId, { lastInput: payload.input });
      res.end();
      return;
    }

    res.writeHead(404).end();
  });
}
