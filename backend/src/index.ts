import { createBackendApp } from "./app.js";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
createBackendApp({ packsDir: join(repoRoot, "packs") }).listen(
  Number(process.env.PORT ?? 8000),
  () => console.error("backend listening"),
);
