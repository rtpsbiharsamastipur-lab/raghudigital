# Safety reference modules

These modules are isolated reference implementations for the RAGHU BABA ONLINE SERVICE upgrade. They are not imported by `index.html`, do not connect to Firebase, and do not access production records.

## Run tests

Requires Node.js 18 or newer:

```sh
node --test
```

Run from this directory. Tests cover:
- Wallet refund/recharge/transfer idempotency and retailer archival.
- Read-only schema inventory privacy (structure only; no scalar values).
- Provider API adapter boundaries (HTTPS, same-origin paths, POST idempotency, safe errors).
- Generic webhook HMAC verification (exact raw bytes, malformed/tampered signatures, secret validation).

## Modules

- `src/wallet-engine.mjs`: in-memory wallet business-rule reference only.
- `src/schema-inventory.mjs`: structural inventory for a user-supplied JSON export; no Firebase connection and no writes.
- `src/provider-client.mjs`: generic server-side HTTPS API adapter foundation. It is not a provider-specific integration and must never be bundled into browser code.
- `src/webhook-signature.mjs`: generic server-side HMAC-SHA256 webhook signature verifier. Provider-specific signing formats and replay protection must be confirmed before use.

## Production boundary

These modules are not durable or safe for multi-user production. Before production use, implement equivalent logic in a trusted server environment and a database transaction; authenticate and authorize every operation; use durable unique idempotency keys; add audit metadata and concurrency tests; and verify backup/restore. Provider-specific APIs require official documentation, authorization, sandbox testing, and server-side secrets. No live Firebase data or rules were changed.
