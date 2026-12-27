import test from "node:test";
import assert from "node:assert/strict";
import { validateRetailerProvisionInput } from "../src/retailer-core.mjs";

test("normalizes valid retailer provisioning details", () => {
  assert.deepEqual(validateRetailerProvisionInput({
    retailerId: "retailer_001", email: " SHOP@example.com ", displayName: " Shop One "
  }), { retailerId: "retailer_001", email: "shop@example.com", displayName: "Shop One" });
});

test("rejects invalid retailer IDs, email addresses and empty names", () => {
  assert.throws(() => validateRetailerProvisionInput({ retailerId: "x", email: "a@b.com", displayName: "Shop" }), /INVALID_RETAILER_ID/);
  assert.throws(() => validateRetailerProvisionInput({ retailerId: "retailer_001", email: "bad", displayName: "Shop" }), /INVALID_EMAIL/);
  assert.throws(() => validateRetailerProvisionInput({ retailerId: "retailer_001", email: "a@b.com", displayName: " " }), /INVALID_DISPLAY_NAME/);
});

test("rejects arrays and non-object request bodies", () => {
  assert.throws(() => validateRetailerProvisionInput([]), /INVALID_BODY/);
  assert.throws(() => validateRetailerProvisionInput(null), /INVALID_BODY/);
});
