# Existing Portal Technical Audit

Reviewed branch: `ai-portal-upgrade-2026-12-27`  
Reviewed source: `index.html` (existing portal, 4,549 lines at time of review)  
Scope: static source inspection only. No live Firebase data or rules were read or changed.

## Findings confirmed in source

| Area | Location | Finding | Risk / next action |
|---|---:|---|---|
| Admin login | `index.html:1888` and legacy path `2248` | Hardcoded admin password comparison uses `admin123`. | Critical. Move admin authentication to Firebase Auth plus trusted role authorization. Rotate credentials only after a tested recovery path exists. |
| Retailer login | `index.html:1919-1950` | Browser downloads the complete `/retailers.json` collection and compares stored password fields in JavaScript. | Critical. Authenticate server-side; retailer must never be able to read other retailers' credentials or full profiles. |
| Local session cache | `index.html:1745`, `1919-1950` | Session/profile data is written to localStorage. | High. Store only non-sensitive session state; do not cache passwords or the full retailer collection. |
| Refund workflow | `index.html:3118-3189` | Wallet is credited first, then order is marked Refunded in a separate request. | Critical financial consistency risk. Use a trusted transaction with an idempotency key and immutable ledger entry. |
| Retailer deletion | `index.html:3328-3342` | Admin UI issues a direct DELETE to `/retailers/{mobile}.json`. | Critical data-retention risk. Replace with archive/disable only. Preserve wallet and order history. |
| Recharge approval | `index.html:3619-3710` | Wallet credit and request status update are separate operations. | Critical financial consistency risk. Use a single trusted transaction; reject retries after an idempotency key is consumed. |
| Retailer email update | `index.html:3315-3326` | Reads and PUTs the complete retailer record to update one email field. | High. Use a narrow field update to avoid overwriting concurrent changes. |
| Admin transfer | `index.html:3347 onward` | Wallet mutation and transfer history are handled as separate operations. | High. Couple balance and ledger writes in one server-side transaction. |
| Expired PDF cleanup | `index.html:1763-1795` | Removes old admin-uploaded PDF delivery payloads after 10 days while retaining order metadata. | Review retention policy and confirm users have had time to retrieve files. This does not delete retailer accounts, but it does remove stored PDF payloads. |

## Important distinction

These are findings in the checked-in browser code. They do not prove that an attacker has accessed the database, and they do not reveal the currently deployed Firebase Security Rules. The repository did not contain a Firebase rules file during this review. The deployed rules therefore remain unverified.

## Immediate safe changes prepared

- A separate AI dashboard preview exists at `ai-portal-preview.html`; it is not wired to live data.
- The upgrade plan defines no-hard-delete, backup, ledger, idempotency, and staged-release requirements.
- No production HTML, Firebase data, Firebase rules, or deployment settings were modified.

## Recommended implementation order

1. Build a staging copy and verified backup/restore test.
2. Establish Firebase Auth and role-based rules without breaking current retailer access.
3. Move wallet/refund/recharge/transfer actions behind trusted transactional endpoints.
4. Remove the hard-delete UI and replace it with archive-only behavior.
5. Migrate retailer authentication with a recovery process; do not bulk-change passwords or delete old fields before validation.
6. Add the AI assistant and service-provider APIs after the secure backend is working.
