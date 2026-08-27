import { createServer } from "node:http";
import { signJwt, verifyJwt } from "@dsh/common";

const USERS: Record<string, { password: string; access: string[] }> = {
  admin: { password: "admin", access: ["agent:*"] },
  demo: { password: "demo", access: ["agent:hello-agent"] },
};

async function readJson(req: import("node:http").IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  return JSON.parse(Buffer.concat(chunks).toString() || "{}");
}

export function createAuthApp(secret = process.env.JWT_SECRET ?? "dev-jwt-secret") {
  return createServer(async (req, res) => {
    if (req.method === "POST" && req.url === "/login") {
      const body = (await readJson(req)) as { username?: string; password?: string };
      const user = body.username ? USERS[body.username] : undefined;
      if (!user || user.password !== body.password) {
        res.writeHead(401, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: "invalid credentials" }));
        return;
      }
      const token = signJwt(
        {
          sub: body.username!,
          access: user.access,
          exp: Math.floor(Date.now() / 1000) + 3600,
        },
        secret,
      );
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ token, access: user.access }));
      return;
    }

    if (req.method === "POST" && req.url === "/verify") {
      const body = (await readJson(req)) as { token?: string };
      const payload = body.token ? verifyJwt(body.token, secret) : null;
      if (!payload) {
        res.writeHead(401, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: "invalid token" }));
        return;
      }
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ valid: true, sub: payload.sub, access: payload.access }));
      return;
    }

    if (req.url === "/health") {
      res.writeHead(200).end("ok");
      return;
    }

    res.writeHead(404).end();
  });
}
