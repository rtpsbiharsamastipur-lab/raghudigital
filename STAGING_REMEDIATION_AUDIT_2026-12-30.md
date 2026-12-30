# Staging remediation audit — 2026-12-30

## Scope and safety
- Audited the default-branch static site source and repository tree.
- Work branch: `staging/portal-audit-2026-12-30`.
- No production Firebase project, production data, secrets, authentication rules, or live deployment were changed.
- Repository currently contains only `index.html`, `official-all-portal.html`, `premium-preview.html`, `README.md`, and one image asset directory. No Firebase Functions source, package manifest, Firebase configuration, or test harness was present in the inspected tree.

## Confirmed findings in `index.html`
1. **Critical — hard-coded administrator credential.** `handleLoginAction()` compares the entered password to a literal `admin123` and constructs an admin session in browser code (around lines 2111–2125). A legacy login handler repeats the same credential (around lines 2472–2487). This is not a safe authentication boundary.
2. **Critical — retailer passwords handled as plaintext.** Retailer login/profile/password code reads and writes `pass` / password fields through the Realtime Database REST endpoint (for example around lines 2921–2929). Browser-side password comparison is not secure authentication.
3. **High — wallet writes are not transactional.** Admin wallet transfer writes the retailer wallet first and the transfer-history record separately (around lines 3613–3642). A partial failure can leave the ledger/history inconsistent.
4. **High — recharge approval is a multi-step non-atomic operation.** It checks pending status and duplicate UTR, writes wallet balance, then separately patches request status (around lines 3902–3941). Concurrent approvals or a failure between writes can cause inconsistent balances/status.
5. **High — order refund is a multi-step non-atomic operation.** Retailer cancellation writes the wallet refund and then separately finalizes the order status (around lines 4690–4704). A failure between these writes can create a refund/status mismatch. Existing lock fields do not provide a server-enforced transaction guarantee.

## Safe remediation sequence (requires a configured staging Firebase project)
1. Add Firebase project configuration and a separate staging-only Functions workspace; do not reuse production project IDs or secrets.
2. Implement Firebase Authentication for admin and retailers, server-side role checks, and a migration path for existing retailer accounts. Do not silently invalidate existing accounts.
3. Move wallet credit/debit, recharge approval, and cancellation/refund into callable/server endpoints using database transactions or an idempotent ledger design. Enforce request status and duplicate UTR checks server-side.
4. Add staging emulator/integration tests for login roles, concurrent recharge approval, duplicate UTR, wallet transfer partial failure, order cancellation/refund retries, and retailer isolation.
5. Run tests against staging only, then open a reviewed PR. Production deployment and production Firebase changes require separate explicit approval.

## Not verified
- Real admin or retailer login, dashboard navigation, live wallet/recharge/order/refund flows, browser console behavior, and alarm playback were not exercised with test accounts.
- No Firebase staging project configuration, service credentials, test identities, or emulator setup were available in the repository tree. No claims of end-to-end success are made.
