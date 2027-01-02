# Staging security audit — 2027-01-02

Repository: rtpsbiharsamastipur-lab/raghudigital
Base branch: main
Audit branch: staging/security-audit-2027-01-02
Audited file: index.html
Audited blob SHA: fb8a37650828a869afc1b7cd33acc3c1a80e01bc

## Scope and safety

This is a documentation-only staging commit. No application code, production Firebase configuration, production data, secrets, authentication/security rules, wallet/recharge/order logic, or live deployment was changed.

## Findings

### Critical — client-side hard-coded Admin credential
Evidence: index.html lines 2117–2122 compare the entered password to the literal `admin123` and create an Admin session in browser JavaScript. A second legacy login path at lines 2477–2485 repeats the same credential check.
Impact: anyone who can inspect the public page source can recover the credential and attempt Admin access. Client-side checks cannot enforce an administrative boundary.
Safe remediation plan: replace both paths with server-verified Firebase Authentication plus an Admin role/claim enforced by server-side authorization and database rules. Do not remove the legacy path until compatibility and account migration tests pass.

### Critical — legacy retailer password handling
Evidence: the legacy login path at lines 2487–2490 checks `userObj.pass === p`; further retailer login code reads retailer records from the database. The new login path must be reviewed end-to-end before changing storage.
Impact: password material appears to be handled as a retailer record field rather than solely by a trusted authentication provider.
Safe remediation plan: migrate retailer authentication to Firebase Authentication using a controlled account migration/reset process. Never copy plaintext passwords into Auth custom claims or logs. Keep retailer profile and wallet data separate from credentials.

### High — financial state consistency requires server-side review
Evidence from the previous audit: wallet balance and history, recharge credit and request status, and refund credit and order status are updated in separate operations.
Impact: partial failures or retries may leave state inconsistent or cause duplicate credits/refunds.
Safe remediation plan: do not alter these paths in this audit. Later implement idempotent server-side transactions with immutable ledger entries and reconciliation tests, after explicit approval for financial logic changes.

### High — page is configured to use production Firebase
Evidence: index.html lines 1672–1681 set FIREBASE_URL and firebaseConfig projectId to `raghudigital-b685f`.
Impact: a staging copy of this page would still contact production Firebase unless isolated configuration is introduced.
Safe remediation plan: create a separate staging Firebase project and staging-only configuration through a reviewed environment-specific build/deployment setup. Never place production secrets in staging.

## Static checks performed

- 89 inline event-handler attributes found; 67 distinct handler names.
- No missing top-level function declarations found by a basic name scan.
- No duplicate HTML IDs found.
- One relative link found: `./official-all-portal.html`; target file exists in this repository.
- These checks do not prove browser runtime correctness or end-to-end workflow behavior.

## Not verified

Live-site availability, browser console/runtime, Admin and Retailer login, dashboard navigation, wallet, recharge, service orders, delivery/refunds, and notification alarm were not exercised in a real browser session during this audit.

## Approval boundary

No production changes or deployments were made. Authentication/security-rule changes and all wallet/recharge/order financial logic remain blocked pending separate explicit approval.
