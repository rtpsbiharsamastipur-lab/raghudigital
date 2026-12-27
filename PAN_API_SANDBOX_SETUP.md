# StampMitra PAN Sandbox backend

Status: provider-specific server adapter and tests are prepared on the isolated feature branch. This is not deployed and is not yet connected to the portal UI.

## What it does

- Firebase Functions v2 endpoint: `verifyPanSandbox` in `functions/index.js`.
- Calls only StampMitra's documented `POST https://api-b2b.stampmitra.in/v1/verify/pan` endpoint.
- Requires a Firebase ID token with the trusted custom claim `admin: true`.
- Restricts browser origins to the explicit `PORTAL_ALLOWED_ORIGINS` list.
- Accepts only a Sandbox key with the `sk_test_` prefix. Live keys are rejected.
- Normalizes and validates PAN input before making a paid/provider request.
- Returns only a small set of result fields; provider error bodies and secrets are not returned.
- No customer data is persisted and no wallet is credited/debited by this function.

## Important current portal limitation

The existing `index.html` uses a legacy retailer/admin login flow and direct Realtime Database REST calls. It does not currently establish Firebase Authentication ID tokens or trusted admin custom claims. Therefore this endpoint deliberately does **not** accept the current browser login as proof of admin identity, and the UI is not wired to it. Do not weaken the endpoint to make the old login work. A separate authentication migration is required before safely enabling the UI.

## Deploy prerequisites (not performed)

1. Confirm the Firebase project and hosting target with the owner.
2. Enable Firebase Authentication and migrate admin access safely; do not bulk-reset retailer passwords.
3. Assign the `admin: true` custom claim only to the verified admin UID using a trusted admin process.
4. Configure `STAMPMITRA_API_KEY` as a Firebase Functions secret using the owner's local secure terminal. Never put it in GitHub, source code, chat, or browser storage.
5. Set `PORTAL_ALLOWED_ORIGINS` to the exact HTTPS portal origin(s).
6. Run the unit tests, then deploy only the function to a non-production Firebase project first.
7. Test with synthetic Sandbox PANs such as `SNDBX0001F`; do not use real customer PANs in sandbox.
8. Production access, live key, funding, UI enablement, and production deployment each require separate review and explicit approval.

## Install and test

From this folder:

```sh
npm install
npm test
```

To set the secret locally after Firebase project verification:

```sh
firebase functions:secrets:set STAMPMITRA_API_KEY
```

The CLI prompts for the value; do not put it in shell history or commit it. This repository does not yet contain a verified Firebase CLI project configuration, so deployment commands are intentionally not included.

## Provider documentation

- https://developer.stampmitra.in/docs/verification/pan
- https://developer.stampmitra.in/docs

Sandbox responses are synthetic and do not verify real PAN records. Live PAN verification is priced per answered call; never switch to a live key or fund a wallet without explicit owner approval.
