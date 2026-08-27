#!/usr/bin/env node
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const root = process.argv[2] ?? process.cwd();
const issues = [];

function walk(dir) {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === "dist") continue;
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walk(p);
    else if (name.endsWith(".ts") && !name.endsWith(".spec.ts")) {
      const src = readFileSync(p, "utf8");
      if (src.includes("waterfall") && !src.includes("next(")) {
        issues.push(`${p}: waterfall listener may miss next()`);
      }
    }
  }
}

walk(root);
if (issues.length) {
  console.error(issues.join("\n"));
  process.exit(1);
}
console.error("waterfall-lint: ok");
