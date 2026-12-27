# Trusted backend transaction contract

Status: design specification only. No live Firebase rules, records, credentials, or deployments have been accessed or changed.

## Boundary

The browser must not decide whether a financial operation is authorized. The future web client should call authenticated backend endpoints. The backend must derive the acting user and role from a verified authentication token; it must never trust a client-supplied retailer ID as proof of identity or admin privilege.

## Required operations

### Refund an order

Input: order ID, request idempotency key, optional reason.

Within one database transaction:
1. Load the order and verify it exists and is in a refundable state.
2. Resolve the retailer from the order record, not from an untrusted client field.
3. Check that the idempotency key is unused, or that it maps to this exact same operation.
4. Mark the order refunded and record the refund timestamp and actor.
5. Increase the retailer's wallet balance.
6. Append one immutable ledger entry with amount in integer paise, operation type, order ID, actor, timestamp, and idempotency key.
7. Persist the idempotency result.

If any step fails, the whole transaction must fail. Repeated identical requests return the original result and must not credit again. Reusing a key for a different operation must be rejected.

### Approve a recharge

Verify admin authorization and the pending recharge request. In one transaction, transition it to approved, credit the correct retailer, append one ledger entry, and persist the idempotency result. A duplicate UTR check is an additional validation, not a substitute for idempotency.

### Transfer between retailers

Verify admin authorization and both retailer records. In one transaction, check sufficient source balance, debit source, credit destination, append paired or clearly linked ledger entries, and persist the idempotency result. Reject archived accounts unless an explicit, audited exception policy is approved.

### Archive a retailer

Require admin authorization. Set an archived status and audit metadata. Never delete the retailer record, wallet ledger, orders, recharge requests, or historical references. Block new sign-in and new transactions according to policy, while preserving read-only history access for authorized staff.

## Data model requirements

- Store money as integer paise; format rupees only for display.
- Ledger entries are append-only. Corrections use compensating entries, never edits or deletes.
- Every mutation carries actor ID, server timestamp, operation ID, and idempotency key.
- Use narrowly scoped field updates; never replace an entire retailer record to update one field.
- Use server-generated IDs and timestamps where possible.
- Add audit logs for approvals, refunds, transfers, account archive/unarchive, and role changes.

## Authorization requirements

- Retailer can read only their own permitted profile, orders, and wallet history.
- Retailer cannot directly write wallet balances, ledger entries, recharge approval state, refund state, or roles.
- Only trusted backend code can perform financial mutations.
- Admin privileges must be checked server-side on every privileged operation.
- Do not publish permissive database rules. Existing production rules must be inspected and backed up before any change.

## Migration and release gates

1. Export and verify a restorable backup of the complete existing database.
2. Inspect current deployed rules and map all existing data shapes.
3. Implement endpoints in a staging Firebase project with synthetic records only.
4. Test concurrency, retries, duplicate requests, insufficient balance, archived accounts, authorization failures, and rollback.
5. Reconcile synthetic ledger totals against wallet balances.
6. Run a read-only compatibility test against production schema without writing.
7. Obtain explicit approval before any production rules change, migration, or deployment.

## Important implementation note

Firebase Realtime Database transactions can protect data only when all related values are within a transaction-compatible common location. If wallet, order, and ledger records are stored in separate branches, a naive sequence of independent updates is not atomic. The production data layout and transaction strategy must be designed after inspecting the actual schema. Do not copy the in-memory reference engine into production as-is.
