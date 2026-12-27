const RETAILER_ID = /^[A-Za-z0-9_-]{3,64}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateRetailerProvisionInput(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("INVALID_BODY");
  const retailerId = typeof input.retailerId === "string" ? input.retailerId.trim() : "";
  const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  const displayName = typeof input.displayName === "string" ? input.displayName.trim() : "";
  if (!RETAILER_ID.test(retailerId)) throw new TypeError("INVALID_RETAILER_ID");
  if (email.length > 254 || !EMAIL.test(email)) throw new TypeError("INVALID_EMAIL");
  if (!displayName || displayName.length > 100) throw new TypeError("INVALID_DISPLAY_NAME");
  return Object.freeze({ retailerId, email, displayName });
}

export function createInitialWallet(retailerId, createdAt) {
  if (typeof retailerId !== "string" || !RETAILER_ID.test(retailerId)) {
    throw new TypeError("INVALID_RETAILER_ID");
  }
  if (typeof createdAt !== "string" || !createdAt) {
    throw new TypeError("INVALID_CREATED_AT");
  }
  return {
    retailerId,
    balancePaise: 0,
    archived: false,
    createdAt,
    updatedAt: createdAt,
    ledger: [],
    idempotency: {}
  };
}

export function validateRetailerActivationTarget(userRecord, retailerId) {
  if (!userRecord || typeof userRecord !== "object") throw new TypeError("RETAILER_NOT_FOUND");
  if (typeof retailerId !== "string" || !RETAILER_ID.test(retailerId)) throw new TypeError("INVALID_RETAILER_ID");
  if (userRecord.customClaims?.retailerId !== retailerId) throw new Error("RETAILER_ID_MISMATCH");
  if (userRecord.disabled !== true) throw new Error("RETAILER_NOT_PENDING_ACTIVATION");
  return true;
}

export function toRetailerAdminRecord(userRecord) {
  const retailerId = userRecord?.customClaims?.retailerId;
  if (typeof retailerId !== "string" || !RETAILER_ID.test(retailerId)) return null;
  return {
    uid: userRecord.uid,
    retailerId,
    email: typeof userRecord.email === "string" ? userRecord.email : null,
    displayName: typeof userRecord.displayName === "string" ? userRecord.displayName : "",
    disabled: userRecord.disabled === true,
    status: userRecord.disabled === true ? "PENDING_ACTIVATION" : "ACTIVE"
  };
}

/**
 * RTDB transaction updater: create only an absent wallet. Existing records are
 * returned unchanged so onboarding can never reset an existing balance/ledger.
 */
export function createWalletIfMissing(current, retailerId, createdAt) {
  if (current !== null && current !== undefined) return undefined;
  return createInitialWallet(retailerId, createdAt);
}
