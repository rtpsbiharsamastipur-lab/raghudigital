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

test("creates a zero-balance wallet schema without overwriting retailer data", async () => {
  const { createInitialWallet } = await import("../src/retailer-core.mjs");
  assert.deepEqual(createInitialWallet("retailer_001", "2026-12-27T00:00:00.000Z"), {
    retailerId: "retailer_001", balancePaise: 0, archived: false,
    createdAt: "2026-12-27T00:00:00.000Z", updatedAt: "2026-12-27T00:00:00.000Z",
    ledger: [], idempotency: {}
  });
});

test("activation only accepts disabled account with matching retailer claim", async () => {
  const { validateRetailerActivationTarget } = await import("../src/retailer-core.mjs");
  assert.equal(validateRetailerActivationTarget({ disabled: true, customClaims: { retailerId: "retailer_001" } }, "retailer_001"), true);
  assert.throws(() => validateRetailerActivationTarget({ disabled: false, customClaims: { retailerId: "retailer_001" } }, "retailer_001"), /RETAILER_NOT_PENDING_ACTIVATION/);
  assert.throws(() => validateRetailerActivationTarget({ disabled: true, customClaims: { retailerId: "other_001" } }, "retailer_001"), /RETAILER_ID_MISMATCH/);
});

test("admin retailer listing exposes only mapped retailer accounts and safe fields", async () => {
  const { toRetailerAdminRecord } = await import("../src/retailer-core.mjs");
  assert.deepEqual(toRetailerAdminRecord({
    uid: "uid-123", email: "shop@example.com", displayName: "Shop",
    disabled: true, customClaims: { retailerId: "retailer_001", admin: true },
    passwordHash: "must-not-leak", tokensValidAfterTime: "secret"
  }), {
    uid: "uid-123", retailerId: "retailer_001", email: "shop@example.com",
    displayName: "Shop", disabled: true, status: "PENDING_ACTIVATION"
  });
  assert.equal(toRetailerAdminRecord({ uid: "admin-uid", customClaims: { admin: true } }), null);
});

test("wallet provisioning only creates a missing wallet and never overwrites existing data", async () => {
  const { createWalletIfMissing } = await import("../src/retailer-core.mjs");
  const created = createWalletIfMissing(null, "retailer_009", "2026-12-27T00:00:00.000Z");
  assert.equal(created.balancePaise, 0);
  const existing = { retailerId: "retailer_009", balancePaise: 98765, ledger: [{ id: "keep" }] };
  assert.equal(createWalletIfMissing(existing, "retailer_009", "2026-12-27T00:00:00.000Z"), undefined);
  assert.equal(existing.balancePaise, 98765);
  assert.equal(existing.ledger[0].id, "keep");
});
