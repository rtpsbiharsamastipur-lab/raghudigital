# Consolidated portal audit — 2027-01-02

Repository: rtpsbiharsamastipur-lab/raghudigital
Base branch: main
Audit branch: staging/security-audit-2027-01-02

## Scope

Reviewed the three root HTML pages: `index.html`, `premium-preview.html`, and `official-all-portal.html`, plus the repository root and `assets/` listing. The two large portal pages contain substantially matching application logic. The audit is static source review only.

No application code, production Firebase data, credentials, rules, wallet/recharge/order records, or live deployment was changed.

## Findings requiring remediation

### 1. Critical — Admin login is a public hard-coded browser password

In `index.html`, `handleLoginAction()` compares the Admin password with literal `admin123` (lines 2117–2124). A second legacy login function repeats the same credential (lines 2472–2485). The same patterns are present in `premium-preview.html`.

A password embedded in public JavaScript is not an authentication boundary. The client also creates an Admin session object itself and stores it in local storage. Hiding Admin controls in the UI does not protect database operations.

**Required fix:** Firebase Authentication or another trusted identity provider, server-verified Admin role/custom claims, and database rules that enforce role and ownership. Remove both legacy and current client-side Admin bypasses only as part of a tested migration, not as a blind text replacement.

### 2. Critical — Retailer passwords are read and stored as ordinary database fields

The current retailer login downloads the retailer records from `/retailers.json` and compares `pass`, `password`, `loginPassword`, or `login_password` in browser JavaScript (index lines 2153–2179). The legacy path also compares `userObj.pass` directly (lines 2487–2500). Password change writes the new password back to `retailers/{id}/pass` (lines 2921–2929).

**Required fix:** migrate retailer sign-in to Firebase Authentication with a controlled migration/reset process. Keep credentials out of retailer profile records and never store plaintext passwords in local storage, database records, logs, or custom claims.

### 3. Critical — production Firebase is hard-wired into both portal pages

The page loads Firebase Auth SDK, but the main login path still reads retailer records directly through unauthenticated-style REST calls and does not use the Firebase Auth SDK for that password check. The config in `index.html` points to project `raghudigital-b685f` (lines 1671–1685); the same production project configuration exists in `premium-preview.html`.

**Required fix:** create/confirm an isolated staging Firebase project and move staging builds to staging-only config and rules. Verify the actual production and staging database rules privately before any change. Do not copy production records into staging without an approved, sanitized migration.

### 4. Critical — order charge is not an atomic transaction

In `submitOrderAction()` (index lines 4216–4249), the browser writes the reduced wallet balance first, then separately writes the order. Neither write checks `response.ok`. If the wallet write succeeds and order creation fails, funds can be deducted without an order. If wallet write fails but order creation succeeds, an order can be created without a successful deduction. The balance check is based on a client-side cached value.

**Required fix:** move order creation and debit into one trusted server-side transaction with authoritative balance validation, idempotency key, and immutable ledger entry. Add retry and partial-failure reconciliation tests.

### 5. Critical — recharge approval is a multi-step, non-atomic credit

In `approveRecharge()` (index lines 3902–3947), the code checks status and UTR, reads the wallet, writes the new wallet balance, then separately updates the recharge request to Approved. A failure after the wallet credit but before the request status update leaves a credited request marked Pending. Concurrent approvals can also race despite the client-side pre-check.

**Required fix:** one server-side transaction/atomic operation that claims the request once, validates UTR uniqueness, credits wallet, writes ledger, and marks request approved together. Use immutable unique request IDs and idempotency.

### 6. Critical — refund is also split across independent writes

In `saveOrderDeliveryOrRefund()` (index lines 3391–3415), refund handling reads the wallet, writes the increased balance, then separately patches the order status. The HTTP results of those writes are not checked before the success alert.

**Required fix:** one server-side atomic refund operation with a unique refund ledger entry, status transition guard, and idempotency. Never retry a refund based only on the browser alert.

### 7. High — local storage is treated as a session source

The page writes `raghu_active_user` and retailer records into local storage. Local storage can be edited by the browser user and cannot establish Admin or Retailer identity. Any privileged operation must be re-authorized by the backend, not trusted from a local role value.

### 8. High — public data exposure and authorization need rules review

The frontend requests broad collections such as `/retailers.json`, `/service_orders.json`, and `/recharge_requests.json`. This source review does not establish what the live database rules allow. If broad reads are permitted, retailer personal information, application data, uploaded documents, and financial records may be exposed.

**Required fix:** review and test Firebase Realtime Database rules for least-privilege read/write access, owner-only retailer records, Admin-only queues, and protected document storage. Do not test by downloading production data.

### 9. High — PAN/manual receipt must remain clearly non-official

The code contains a manually generated PAN customer copy and already labels it as not an official UTIITSL receipt. Preserve this warning; do not present a manually generated receipt as proof of submission or allotment.

## Page and repository inventory

- `index.html`: main portal; 4,794 lines in the fetched staging-branch copy.
- `premium-preview.html`: large preview page with matching core login and financial code.
- `official-all-portal.html`: static official-portal link directory; one relative link from the main page resolves to this file.
- `assets/category-icons.webp`: one listed asset.
- Root listing contains no package manifest, automated test suite, or GitHub Actions workflow file. The staging branch currently has no workflow runs recorded for the audited commit.

## Static checks

- `index.html`: 91 inline event-handler attributes, 1 form, 3 script tags, no duplicate literal HTML IDs found by the basic scan.
- `premium-preview.html`: 90 inline event-handler attributes, 1 form, 3 script tags, no duplicate literal HTML IDs found by the basic scan.
- `official-all-portal.html`: 0 inline event-handler attributes, 1 script tag, no duplicate literal HTML IDs found by the basic scan.
- No `eval()` call found in the three pages.
- The two large pages both contain the hard-coded Admin password and production Firebase configuration.
- These are source scans, not browser/runtime or security-rule tests.

## What remains unverified

No real-browser test was run. Admin/Retailer login, OTP, navigation, order submission, wallet debit, recharge approval, refund, file upload/download, and notification alarm are not certified as working. Production Firebase rules and live database exposure were not queried. No live availability claim is made.

## Safe completion boundary

The identified authentication and financial defects cannot be responsibly fixed by editing HTML alone. They require backend authorization, database rules, transaction functions, and a controlled migration plan. Making a quick frontend-only change could lock out existing retailers, corrupt balances, duplicate credits/refunds, or expose customer data.

Therefore this commit records the complete static findings only. No application code or production service was modified. The production-safe remediation needs an approved isolated staging Firebase project and test accounts before code can be validated. Production deployment remains blocked until explicit approval and end-to-end verification.
