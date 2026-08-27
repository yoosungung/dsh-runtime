import { createExtAuthzApp } from "./app.js";

const port = Number(process.env.PORT ?? 8003);
createExtAuthzApp({
  jwtSecret: process.env.JWT_SECRET ?? "dev-jwt-secret",
  authUrl: process.env.AUTH_URL ?? "http://127.0.0.1:8001",
  deployApiUrl: process.env.DEPLOY_API_URL ?? "http://127.0.0.1:8002",
  poolAddr: process.env.POOL_ADDR ?? "127.0.0.1:8080",
}).listen(port, () => {
  console.error(`ext-authz listening on :${port}`);
});
