import type { JsonObject } from "./schemas.js";

export function deepMerge(base: JsonObject, override: JsonObject): JsonObject {
  const out: JsonObject = { ...base };
  for (const [key, value] of Object.entries(override)) {
    if (
      value &&
      typeof value === "object" &&
      !Array.isArray(value) &&
      out[key] &&
      typeof out[key] === "object" &&
      !Array.isArray(out[key])
    ) {
      out[key] = deepMerge(out[key] as JsonObject, value as JsonObject);
    } else {
      out[key] = value;
    }
  }
  return out;
}

/** Merge L2/L3 plugin-id keyed config fragments into cordis rows */
export function mergePluginConfigs(
  rows: Array<{ id: string; config?: JsonObject }>,
  l2: JsonObject,
  l3: JsonObject,
): Array<{ id: string; config?: JsonObject }> {
  const mergedL2L3 = deepMerge(l2, l3);
  return rows.map((row) => {
    const fragment = mergedL2L3[row.id];
    if (!fragment || typeof fragment !== "object" || Array.isArray(fragment)) {
      return row;
    }
    return {
      ...row,
      config: deepMerge(row.config ?? {}, fragment as JsonObject),
    };
  });
}
