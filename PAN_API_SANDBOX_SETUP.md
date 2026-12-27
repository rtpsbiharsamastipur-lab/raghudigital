# StampMitra PAN Sandbox backend

Status: isolated backend adapter and browser client are prepared on branch `ai-portal-upgrade-2026-12-27`. Nothing here is deployed or connected to the live portal.

## Prepared components

- Firebase Functions v2 endpoint `verifyPanSandbox` in `functions/index.js`.
- Server-only StampMitra API key via Firebase Secret `STAMPMITRA_API_KEY`; function rejects anything except `sk_test_`.
- Firebase ID token verification and strict `admin: true` custom claim.
- Exact origin allowlist via `PORTAL_ALLOWED_ORIGINS`.
- Browser adapter `functions/src/pan-admin-client.mjs`; it sends only Firebase ID token and PAN input, never the provider key.
- Tests for backend validation, auth, CORS, sandbox-only enforcement, and browser adapter.
- Local-only claim bootstrap utility `functions/scripts/set-admin-claim.mjs`.

## Why this is not wired into current index.html yet

The existing portal's current admin login is a hardcoded browser-side password check and the retailer login reads plaintext password fields from Realtime Database. That legacy login does not produce a Firebase Authentication ID token and cannot securely prove admin identity. The new function intentionally refuses that old login. Connecting the PAN panel to the old login would bypass the security boundary and expose a paid identity-verification API to anyone who can use the browser.

Therefore the client adapter is ready for the **new Firebase-authenticated admin session**, but the current production `index.html` remains unchanged. Do not copy a provider key into the HTML or browser localStorage.

## Required staged activation (not performed)

1. Create/confirm a separate Firebase staging project. Do not assume the existing project is staging.
2. Enable Firebase Authentication Email/Password (or another owner-approved provider) in that staging project.
3. Create one verified admin user in Firebase Authentication.
4. Set the `admin: true` custom claim using the local utility only after verifying the exact project ID and UID:
   ```sh
   cd functions
   npm install
   GCLOUD_PROJECT=<staging-project-id> CONFIRM_ADMIN_UID=<verified-uid> node scripts/set-admin-claim.mjs <verified-uid>
   ```
   The script uses Application Default Credentials. Do not commit service-account keys or send credentials in chat. User must sign out/in again to refresh claims.
5. Configure `STAMPMITRA_API_KEY` in the staging project's Firebase Functions Secret Manager using a trusted local terminal:
   ```sh
   firebase functions:secrets:set STAMPMITRA_API_KEY --project <staging-project-id>
   ```
   Paste the sandbox key only into the CLI's secure prompt. Never place it in GitHub, source code, chat, screenshots, browser storage, or logs.
6. Set `PORTAL_ALLOWED_ORIGINS` to the exact staging HTTPS origin. Never use wildcard origins.
7. Deploy only the function to staging after reviewing billing and enabling required Firebase/Google Cloud APIs:
   ```sh
   firebase deploy --only functions:verifyPanSandbox --project <staging-project-id>
   ```
8. Add the browser client adapter to a new Firebase-authenticated admin page and test with synthetic Sandbox PAN data. No live checks or wallet top-up.
9. Only after staging tests and a separate owner approval, plan a migration of the legacy admin login and retailer authentication. Never bulk-reset retailer passwords or alter retailer records as part of this API integration.

## Current blockers

- No confirmed staging Firebase project ID or authorized Firebase CLI session is available in this development environment.
- No Firebase Auth admin UID has been supplied/verified.
- No secret has been installed in Firebase Secret Manager.
- The current portal does not use Firebase Auth for its admin login.
- The repository has no verified Firebase CLI deployment configuration.

These are required owner-controlled steps. Do not deploy to the referenced existing project just because its ID appears in client-side code.

## Install and test

From `functions/`:

```sh
npm install
npm test
node --check index.js
```

Sandbox calls return sample data and do not verify real PAN records. Live access, wallet funding, and production deployment require separate approval.
