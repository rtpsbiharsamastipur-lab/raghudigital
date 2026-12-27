/**
 * Read-only structural inventory for a user-provided Firebase JSON export.
 * Never prints field values, personal identifiers used as object keys, or credentials.
 * This utility does not connect to Firebase or modify the input.
 */

function safeKey(key) {
  // Firebase collections often use phone numbers, emails, or account IDs as keys.
  if (/^\d{8,}$/.test(key) || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(key)) return "[redacted-key]";
  return key;
}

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
    out.push({ path, type: "object", keyCount: keys.length, keys: keys.map(safeKey) });
    for (const key of keys) {
      const segment = safeKey(key);
      describe(value[key], path ? path + "." + segment : segment, out);
    }
    return;
  }
  out.push({ path, type: value === null ? "null" : typeof value });
}

function shapeOf(value) {
  if (Array.isArray(value)) return "array";
  if (value === null) return "null";
  if (typeof value !== "object") return typeof value;
  return "object{" + Object.keys(value).map(safeKey).sort().join(",") + "}";
}

export function createSchemaInventory(input) {
  const entries = [];
  describe(input, "$", entries);
  return {
    generatedAt: new Date().toISOString(),
    privacy: "Structure only; scalar values and personal identifier keys are intentionally omitted.",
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
