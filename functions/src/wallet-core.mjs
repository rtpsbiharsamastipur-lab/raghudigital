/**
 * Pure wallet ledger transaction core.
 * Storage-agnostic transaction core used by the authenticated Firebase wallet API.
 * Call only inside a trusted server-side database transaction after validating actor and target.
 * Amounts are integer paise; ledger is append-only; idempotency is enforced per wallet.
 */
const CREDIT_TYPES = new Set(["CREDIT", "REFUND", "RECHARGE_APPROVAL"]);
const DEBIT_TYPES = new Set(["DEBIT", "TRANSFER_OUT"]);

export function applyWalletMutation(current, command) {
  if (!current || typeof current !== "object" || Array.isArray(current)) throw new TypeError("wallet state is required");
  const { amountPaise, type, idempotencyKey, actorUid, actorRole, referenceId, at } = command || {};
  if (actorRole !== "admin" || typeof actorUid !== "string" || !actorUid) throw new Error("ADMIN_REQUIRED");
  if (!Number.isSafeInteger(amountPaise) || amountPaise <= 0) throw new TypeError("INVALID_AMOUNT_PAISE");
  if (!CREDIT_TYPES.has(type) && !DEBIT_TYPES.has(type)) throw new Error("INVALID_OPERATION_TYPE");
  if (typeof idempotencyKey !== "string" || idempotencyKey.trim().length < 8) throw new Error("INVALID_IDEMPOTENCY_KEY");
  if (typeof referenceId !== "string" || !referenceId) throw new Error("REFERENCE_REQUIRED");
  if (typeof at !== "string" || !at) throw new Error("SERVER_TIMESTAMP_REQUIRED");
  if (current.archived === true) throw new Error("RETAILER_ARCHIVED");

  const balancePaise = current.balancePaise ?? 0;
  if (!Number.isSafeInteger(balancePaise) || balancePaise < 0) throw new Error("INVALID_WALLET_STATE");
  // Realtime Database serializes arrays as numeric-key objects. Normalize both
  // representations before appending so a later transaction never drops history.
  const ledger = Array.isArray(current.ledger)
    ? current.ledger
    : current.ledger && typeof current.ledger === "object"
      ? Object.entries(current.ledger)
          .filter(([key, value]) => /^(0|[1-9]\d*)$/.test(key) && value && typeof value === "object")
          .sort(([a], [b]) => Number(a) - Number(b))
          .map(([, value]) => value)
      : [];
  const keys = current.idempotency && typeof current.idempotency === "object" && !Array.isArray(current.idempotency)
    ? current.idempotency
    : {};
  const fingerprint = [type, amountPaise, referenceId].join(":");
  if (Object.prototype.hasOwnProperty.call(keys, idempotencyKey)) {
    const prior = keys[idempotencyKey];
    if (prior.fingerprint !== fingerprint) throw new Error("IDEMPOTENCY_KEY_REUSED");
    return { state: structuredClone(current), replayed: true, entry: structuredClone(prior.entry) };
  }

  const credit = CREDIT_TYPES.has(type);
  if (!credit && balancePaise < amountPaise) throw new Error("INSUFFICIENT_BALANCE");
  const nextBalance = credit ? balancePaise + amountPaise : balancePaise - amountPaise;
  if (!Number.isSafeInteger(nextBalance)) throw new Error("BALANCE_OVERFLOW");
  const entry = Object.freeze({
    idempotencyKey, type, amountPaise, balanceAfterPaise: nextBalance,
    referenceId, actorUid, at
  });
  const next = {
    ...structuredClone(current),
    balancePaise: nextBalance,
    ledger: [...structuredClone(ledger), entry],
    idempotency: { ...structuredClone(keys), [idempotencyKey]: { fingerprint, entry } }
  };
  return { state: next, replayed: false, entry: structuredClone(entry) };
}
