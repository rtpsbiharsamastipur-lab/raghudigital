/**
 * Read-only structural inventory for a user-provided Firebase JSON export.
 * Never prints field values, IDs, emails, phone numbers, tokens, or credentials.
 * This utility does not connect to Firebase or modify the input.
 */

function describe(value, path, out) {
  if (Array.isArray(value)) {
    out.push({ path, type: "array", count: value.length });
    const sample = value.slice(0, 3);
    const shapes = new Set(sample.map((item) => shapeOf(item)));
    out.push({ path: path + "[]", type: "sample_item_shapes", shapes: [...shapes] });
    if (sample.length) describe(sample[0], path + "[]", out);
    return;
  }
  if (value !== null && typeof value === "object") {
    const keys = Object.keys(value).sort();
    out.push({ path, type: "object", keyCount: keys.length, keys });
    for (const key of keys) describe(value[key], path ? path + "." + key : key, out);
    return;
  }
  out.push({ path, type: value === null ? "null" : typeof value });
}

function shapeOf(value) {
  if (Array.isArray(value)) return "array";
  if (value === null) return "null";
  if (typeof value !== "object") return typeof value;
  return "object{" + Object.keys(value).sort().join(",") + "}";
}

export function createSchemaInventory(input) {
  const entries = [];
  describe(input, "$", entries);
  return {
    generatedAt: new Date().toISOString(),
    privacy: "Structure only; scalar values are intentionally omitted.",
    entries
  };
}

export function inventoryJsonText(jsonText) {
  let parsed;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new TypeError("Input must be valid JSON.");
  }
  return createSchemaInventory(parsed);
}
