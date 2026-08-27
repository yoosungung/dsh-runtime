import { createDshBaseApp } from "./app.js";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../..");
const port = Number(process.env.PORT ?? 8080);

createDshBaseApp({
  deployApiUrl: process.env.DEPLOY_API_URL ?? "http://127.0.0.1:8002",
  repoRoot,
  invokeRunner: join(repoRoot, "scripts/invoke-runner.mjs"),
}).listen(port, () => {
  console.error(`dsh-base listening on :${port}`);
});
