import { createServer } from "node:http";
import { verifyJwt, type ResolveResponse } from "@dsh/common";

export interface ExtAuthzConfig {
  jwtSecret: string;
  authUrl: string;
  deployApiUrl: string;
  poolAddr: string;
}

function bearerToken(req: import("node:http").IncomingMessage): string | null {
  const auth = req.headers.authorization;
  if (!auth?.startsWith("Bearer ")) return null;
  return auth.slice(7);
}

function hasAccess(access: string[], agent: string): boolean {
  return access.some((a) => a === "agent:*" || a === `agent:${agent}`);
}

export function createExtAuthzApp(config: ExtAuthzConfig) {
  return createServer(async (req, res) => {
    if (req.url !== "/check" && req.method !== "POST") {
      if (req.url === "/health") {
        res.writeHead(200).end("ok");
        return;
      }
      res.writeHead(404).end();
      return;
    }

    const token = bearerToken(req);
    if (!token) {
      res.writeHead(401).end();
      return;
    }

    const payload = verifyJwt(token, config.jwtSecret);
    if (!payload) {
      res.writeHead(401).end();
      return;
    }

    const agent = req.headers["x-runtime-agent"] as string | undefined;
    const version = req.headers["x-runtime-version"] as string | undefined;
    if (!agent || !version) {
      res.writeHead(400).end();
      return;
    }

    if (!hasAccess(payload.access, agent)) {
      res.writeHead(403).end();
      return;
    }

    const resolveUrl = `${config.deployApiUrl}/v1/resolve?kind=agent&name=${encodeURIComponent(agent)}&version=${encodeURIComponent(version)}&principal=${encodeURIComponent(payload.sub)}`;
    const resolveRes = await fetch(resolveUrl);
    if (!resolveRes.ok) {
      res.writeHead(403).end();
      return;
    }
    const resolveBody = (await resolveRes.json()) as ResolveResponse;
    const xResolve = Buffer.from(JSON.stringify(resolveBody)).toString("base64");

    res.writeHead(200, {
      "x-pod-addr": config.poolAddr,
      "x-resolve": xResolve,
      "x-principal": payload.sub,
    });
    res.end();
  });
}
