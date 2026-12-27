# Wallet safety reference module

This is an isolated, in-memory reference implementation for the RAGHU BABA ONLINE SERVICE upgrade. It is deliberately not imported by `index.html` and does not connect to Firebase, payment providers, authentication, or production records.

## Run tests

Requires Node.js 18 or newer:

```sh
node --test
```

Run from this directory. The tests cover refund/recharge idempotency, retailer archiving without deleting history, transfers, and money validation.

## Production boundary

This module demonstrates expected business rules only. JavaScript memory state is not durable or safe for multi-user production. Before production use, implement equivalent logic in a trusted server environment and a database transaction; authenticate and authorize every operation; use durable unique idempotency keys; add audit metadata and concurrency tests; and verify backup/restore. No live Firebase data or rules were changed.
