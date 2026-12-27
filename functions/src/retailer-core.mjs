const RETAILER_ID = /^[A-Za-z0-9_-]{3,64}$/;
const EMAIL = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$/;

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
