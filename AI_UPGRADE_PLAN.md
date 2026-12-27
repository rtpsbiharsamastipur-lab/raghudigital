# RAGHU BABA ONLINE SERVICE — Safe AI Upgrade Plan

## Current state

- The existing production entry point remains `index.html`.
- The existing official-service directory remains `official-all-portal.html`.
- `ai-portal-preview.html` is a separate visual preview. It is not connected to Firebase and does not replace the existing portal.
- This work is on branch `ai-portal-upgrade-2026-12-27`; the `main` branch and live Firebase database have not been changed.
- A pre-upgrade backup branch exists: `backup/pre-upgrade-2026-12-27`.

## Non-negotiable data protection rules

1. Never hard-delete a retailer, order, wallet transaction, recharge request, or customer record as part of an upgrade.
2. Use archival/soft-delete with `archivedAt`, `archivedBy`, and a reason. Keep the original record and its history.
3. Before any live migration, export and verify a complete database backup and record its timestamp and size.
4. Never replace a retailer object wholesale when only one field needs changing. Use narrow field updates or trusted server-side transactions.
5. Every wallet movement must create an immutable ledger entry with a unique idempotency key.
6. A refund, recharge approval, or transfer must be processed exactly once, even if a user double-clicks or a network request is retried.
7. Do not deploy security-rule changes or schema migrations until they have been tested against a copy of the current data.

## Existing code risks observed during review

These are code-level findings, not a claim that the live database is currently exposed:

- The browser code contains a hardcoded admin password check (`admin123`) in the current login flow and a legacy login function.
- Retailer credentials are read and compared in browser-side code. Authentication must move to Firebase Authentication or a trusted backend; passwords must not be stored as readable database fields.
- The browser makes direct Realtime Database REST calls for retailer, order, wallet, and recharge data. Authorization must be enforced by database rules and/or a trusted backend, not by hidden buttons or client-side role checks.
- The order rejection/refund flow credits the wallet and changes the order status in separate requests. A failure between those requests can leave inconsistent state or allow duplicate refunds.
- Recharge approval also credits the wallet and updates request status in separate operations. It needs an atomic/idempotent server-side workflow.
- The retailer-management UI exposes a hard-delete function. It must be replaced with an archive action before this UI is used for production administration.
- Firebase Realtime Database rules were not present in the repository root during this review, so their deployed state is unknown. No assumptions should be made about current live permissions.

## Target architecture (low-cost, phased)

### Phase 1 — Stabilize without changing live data
- Keep the old portal and data schema intact.
- Add the new dashboard as a feature-gated interface; keep a clear route back to the existing portal.
- Add read-only diagnostics and a test copy of representative records.
- Replace destructive retailer actions with archive-only behavior in the new admin interface.
- Add automated checks for HTML/JavaScript syntax and critical UI regressions.

### Phase 2 — Secure authentication and authorization
- Use Firebase Authentication for admin and retailer identities.
- Give each retailer access only to their own profile, orders, and wallet history.
- Give admin permissions only through verified server-side claims or trusted backend authorization.
- Remove hardcoded passwords and plaintext password fields only after a tested account migration and recovery plan.
- Keep secrets and privileged credentials out of browser JavaScript.

### Phase 3 — Reliable wallet and order engine
- Introduce an immutable wallet ledger. Do not use the displayed wallet balance as the only financial record.
- Process wallet debit, order creation, refund, recharge approval, and transfer through trusted backend transactions.
- Require a unique idempotency key for each financial action.
- Validate order ownership, amount, current status, and allowed state transition on the server.
- Add reconciliation reports comparing wallet balances with ledger totals.

### Phase 4 — Service APIs and AI assistant
- Integrate only providers that supply documented APIs and authorize this portal to use them.
- Keep manual review for services without a supported API; never simulate a successful government-service submission.
- Use AI for service discovery, form guidance, document checks, support replies, and exception summaries. AI must not independently approve financial transactions or bypass identity/consent checks.
- Log every automated action and provide an admin review trail.

## Release gates

A production release is blocked until all are true:

- Verified backup and restore test completed.
- Firebase rules and authentication model reviewed.
- Existing retailer login and order history tested on a staging copy.
- Wallet debit, refund, recharge approval, and transfer pass retry/double-click tests.
- Archive action tested; no hard-delete path remains in the production admin UI.
- Mobile and desktop regression checks pass.
- User explicitly approves merging and deployment.

## What is not connected yet

The AI preview currently uses sample/placeholder presentation only. It does not read or write live retailer data, process payments, call service-provider APIs, or execute AI actions. Those features require secure backend implementation, provider credentials, permissions, and testing.
