import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { verifyWebhookHmac } from "../src/webhook-signature.mjs";

const secret = "local-test-secret";
const body = Buffer.from('{"event":"payment.updated","id":"evt_123"}');
const digest = createHmac("sha256", secret).update(body).digest("hex");

test("accepts a valid HMAC-SHA256 signature over exact raw bytes", () => {
  assert.equal(verifyWebhookHmac({ rawBody: body, signature: `sha256=${digest}`, secret }), true);
});

test("rejects altered body, wrong secret and malformed signatures", () => {
  assert.equal(verifyWebhookHmac({ rawBody: Buffer.from(body.toString() + " "), signature: digest, secret }), false);
  assert.equal(verifyWebhookHmac({ rawBody: body, signature: digest, secret: "wrong-secret" }), false);
  assert.equal(verifyWebhookHmac({ rawBody: body, signature: "sha256=not-a-digest", secret }), false);
  assert.equal(verifyWebhookHmac({ rawBody: body, signature: "a".repeat(63), secret }), false);
});

test("supports an explicit provider prefix and rejects missing secrets", () => {
  assert.equal(verifyWebhookHmac({ rawBody: body, signature: `v1=${digest}`, secret, prefix: "v1=" }), true);
  assert.throws(() => verifyWebhookHmac({ rawBody: body, signature: digest, secret: "" }), /secret/);
});

test("requires raw request bytes instead of parsed objects", () => {
  assert.throws(() => verifyWebhookHmac({ rawBody: { event: "payment.updated" }, signature: digest, secret }), /rawBody/);
});
