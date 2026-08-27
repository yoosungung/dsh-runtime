import { mergePluginConfigs } from "./merge.js";
import type { CordisPluginRow, JsonObject, ResolveResponse } from "./schemas.js";
import yaml from "js-yaml";
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, cpSync } from "node:fs";
import { join } from "node:path";

export interface MaterializedManifest {
  dir: string;
  cordisPath: string;
  patchPaths: string[];
  rows: CordisPluginRow[];
}

export function parseCordisRows(content: string): CordisPluginRow[] {
  const parsed = yaml.load(content);
  if (!Array.isArray(parsed)) {
    throw new Error("cordis.yml must be a list of plugin rows");
  }
  return parsed as CordisPluginRow[];
}

export function serializeCordisRows(rows: CordisPluginRow[]): string {
  return yaml.dump(rows, { lineWidth: 120, noRefs: true });
}

export function applyRuntimeConfigPatch(
  baseRows: CordisPluginRow[],
  resolve: ResolveResponse,
): CordisPluginRow[] {
  return mergePluginConfigs(baseRows, resolve.source.config, resolve.user.config);
}

export function materializeManifest(
  packDir: string,
  targetDir: string,
  resolve: ResolveResponse,
): MaterializedManifest {
  const basePath = join(packDir, "base.cordis.yml");
  if (!existsSync(basePath)) {
    throw new Error(`missing base.cordis.yml in ${packDir}`);
  }
  mkdirSync(targetDir, { recursive: true });

  const baseContent = readFileSync(basePath, "utf8");
  let rows = parseCordisRows(baseContent);

  const patchesDir = join(packDir, "patches");
  const patchPaths: string[] = [];
  if (existsSync(patchesDir)) {
    for (const file of readdirSync(patchesDir).sort()) {
      if (file.endsWith(".yml") || file.endsWith(".yaml")) {
        patchPaths.push(join(patchesDir, file));
        const patchRows = parseCordisRows(readFileSync(join(patchesDir, file), "utf8"));
        rows = rows.concat(patchRows);
      }
    }
  }

  rows = applyRuntimeConfigPatch(rows, resolve);

  const pluginsSrc = join(packDir, "plugins");
  if (existsSync(pluginsSrc)) {
    cpSync(pluginsSrc, join(targetDir, "plugins"), { recursive: true });
  }

  const cordisPath = join(targetDir, "cordis.yml");
  writeFileSync(cordisPath, serializeCordisRows(rows));

  return { dir: targetDir, cordisPath, patchPaths, rows };
}

export class ManifestCache {
  private readonly map = new Map<string, MaterializedManifest>();

  get(checksum: string): MaterializedManifest | undefined {
    return this.map.get(checksum);
  }

  set(checksum: string, value: MaterializedManifest): void {
    this.map.set(checksum, value);
  }
}

export function buildCordisArgv(materialized: MaterializedManifest): string[] {
  return ["--import", "tsx", "vendor/cordis/bin.js"];
}
