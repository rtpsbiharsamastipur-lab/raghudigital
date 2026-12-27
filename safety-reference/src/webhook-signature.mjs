/**
 * Generic webhook HMAC verifier for trusted server code.
 *
 * Providers use different signing formats. This helper supports only the common
 * HMAC-SHA256 hex digest form; confirm the provider's exact algorithm, signed
 * payload, header format, timestamp/replay policy and key rotation before use.
 * Pass the exact raw request bytes, not parsed/re-serialized JSON.
 */

import { createHmac, timingSafeEqual } from "node:crypto";

export function verifyWebhookHmac({ rawBody, signature, secret, prefix = "sha256=" }) {
  if (!(typeof rawBody === "string" || Buffer.isBuffer(rawBody) || rawBody instanceof Uint8Array)) {
    throw new TypeError("rawBody must contain the exact request bytes.");
  }
  if (typeof secret !== "string" || secret.length === 0) {
    throw new TypeError("A webhook signing secret is required.");
  }
  if (typeof signature !== "string" || typeof prefix !== "string") return false;

  const supplied = signature.startsWith(prefix) ? signature.slice(prefix.length) : signature;
  if (!/^[a-fA-F0-9]{64}$/.test(supplied)) return false;

  const expected = createHmac("sha256", secret).update(rawBody).digest();
  const actual = Buffer.from(supplied, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
