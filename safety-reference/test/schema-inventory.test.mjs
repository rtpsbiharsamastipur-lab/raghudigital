import test from "node:test";
import assert from "node:assert/strict";
import { inventoryJsonText } from "../src/schema-inventory.mjs";

test("inventory reports structure without exposing personal values", () => {
  const report = inventoryJsonText(JSON.stringify({
    retailers: {
      "9876543210": { name: "Example Person", phone: "9876543210", password: "secret-value", wallet: 1250 },
      "1234567890": { name: "Another Person", wallet: 0 }
    },
    orders: [{ status: "Pending", amount: 100 }]
  }));
  const serialized = JSON.stringify(report);
  assert.match(serialized, /retailers/);
  assert.match(serialized, /wallet/);
  assert.doesNotMatch(serialized, /Example Person|9876543210|secret-value|Another Person/);
});

test("invalid JSON is rejected with a safe error", () => {
  assert.throws(() => inventoryJsonText("{broken"), /valid JSON/);
});

test("arrays report their count and sample structure", () => {
  const report = inventoryJsonText('{"items":[{"status":"Pending"},{"status":"Done"}]}');
  assert.ok(report.entries.some((entry) => entry.path === "$.items" && entry.count === 2));
});
