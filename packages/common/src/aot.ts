import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { buildSync } from "esbuild";

export interface AotBuildResult {
  files: Record<string, string>;
  entrypoints: string[];
}

export function compilePluginSources(
  pluginDir: string,
  entryFiles: string[],
): AotBuildResult {
  const files: Record<string, string> = {};
  const entrypoints: string[] = [];

  for (const entry of entryFiles) {
    const absEntry = join(pluginDir, entry);
    const result = buildSync({
      entryPoints: [absEntry],
      bundle: true,
      platform: "node",
      format: "esm",
      write: false,
      target: "node20",
    });
    const outName = entry.replace(/\.ts$/, ".js").replace(/^src\//, "");
    const outPath = join("plugins", outName);
    files[outPath] = result.outputFiles[0].text;
    entrypoints.push(outPath);
  }
  return { files, entrypoints };
}

export function readManifestPackFromDir(packDir: string): {
  baseCordisYml: string;
  patches: Record<string, string>;
} {
  const baseCordisYml = readFileSync(join(packDir, "base.cordis.yml"), "utf8");
  const patches: Record<string, string> = {};
  try {
    const patchesDir = join(packDir, "patches");
    for (const f of readdirSync(patchesDir)) {
      if (f.endsWith(".yml")) {
        patches[f] = readFileSync(join(patchesDir, f), "utf8");
      }
    }
  } catch {
    /* no patches dir */
  }
  return { baseCordisYml, patches };
}
