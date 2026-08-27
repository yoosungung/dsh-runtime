import type { CordisPluginRow } from "./schemas.js";

export interface ValidationIssue {
  path: string;
  message: string;
}

export function validatePatchList(rows: CordisPluginRow[]): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const ids = new Set<string>();
  for (const row of rows) {
    if (!row.id) {
      issues.push({ path: "row", message: "plugin row missing id" });
      continue;
    }
    if (ids.has(row.id)) {
      issues.push({ path: row.id, message: "duplicate plugin id" });
    }
    ids.add(row.id);
  }
  return issues;
}

export function validateSiblingPatches(patches: CordisPluginRow[][]): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  for (const [i, patch] of patches.entries()) {
    for (const row of patch) {
      if ((row as { include?: unknown }).include) {
        issues.push({
          path: `patches[${i}]`,
          message: "nested include patches are forbidden (Sibling Patch List rule)",
        });
      }
    }
  }
  return issues;
}
