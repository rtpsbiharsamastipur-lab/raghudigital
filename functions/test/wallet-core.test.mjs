import test from "node:test";
import assert from "node:assert/strict";
import { applyWalletMutation } from "../src/wallet-core.mjs";

const base = { balancePaise: 10000, ledger: [], idempotency: {}, archived: false };
const cmd = (overrides = {}) => ({
  amountPaise: 2500, type: "CREDIT", idempotencyKey: "request-0001",
  actorUid: "admin-uid", actorRole: "admin", referenceId: "order-1",
  at: "2026-12-27T00:00:00.000Z", ...overrides
});

test("credits balance and appends one ledger entry in a single new state", () => {
  const result = applyWalletMutation(base, cmd());
  assert.equal(result.state.balancePaise, 12500);
  assert.equal(result.state.ledger.length, 1);
  assert.equal(result.entry.balanceAfterPaise, 12500);
});

test("identical retry is idempotent", () => {
  const first = applyWalletMutation(base, cmd());
  const retry = applyWalletMutation(first.state, cmd());
  assert.equal(retry.replayed, true);
  assert.equal(retry.state.balancePaise, 12500);
  assert.equal(retry.state.ledger.length, 1);
});

test("rejects reuse of a key for a different operation", () => {
  const first = applyWalletMutation(base, cmd());
  assert.throws(() => applyWalletMutation(first.state, cmd({ amountPaise: 3000 })), /IDEMPOTENCY_KEY_REUSED/);
});

test("debits only when sufficient balance exists", () => {
  const result = applyWalletMutation(base, cmd({ type: "DEBIT", amountPaise: 4000 }));
  assert.equal(result.state.balancePaise, 6000);
  assert.throws(() => applyWalletMutation(base, cmd({ type: "DEBIT", amountPaise: 20000 })), /INSUFFICIENT_BALANCE/);
});

test("rejects non-admin, archived wallets, and invalid amounts", () => {
  assert.throws(() => applyWalletMutation(base, cmd({ actorRole: "retailer" })), /ADMIN_REQUIRED/);
  assert.throws(() => applyWalletMutation({ ...base, archived: true }, cmd()), /RETAILER_ARCHIVED/);
  assert.throws(() => applyWalletMutation(base, cmd({ amountPaise: 1.5 })), /INVALID_AMOUNT_PAISE/);
});

test("preserves Firebase Realtime Database numeric-key ledger objects", () => {
  const firebaseWallet = {
    balancePaise: 12500,
    ledger: {
      "0": { idempotencyKey: "old-key-0001", type: "CREDIT", amountPaise: 2500, balanceAfterPaise: 12500, referenceId: "old-order", actorUid: "admin-uid", at: "2026-12-26T00:00:00.000Z" }
    },
    idempotency: {},
    archived: false
  };
  const result = applyWalletMutation(firebaseWallet, cmd({ idempotencyKey: "new-key-0002", referenceId: "new-order" }));
  assert.equal(result.state.ledger.length, 2);
  assert.equal(result.state.ledger[0].idempotencyKey, "old-key-0001");
  assert.equal(result.state.ledger[1].idempotencyKey, "new-key-0002");
});

test("replayed Firebase wallet mutation returns the original entry", () => {
  const first = applyWalletMutation(base, cmd());
  const firebaseShape = { ...first.state, ledger: { "0": first.state.ledger[0] } };
  const replay = applyWalletMutation(firebaseShape, cmd());
  assert.equal(replay.replayed, true);
  assert.equal(replay.entry.idempotencyKey, "request-0001");
  assert.equal(replay.state.balancePaise, 12500);
});
