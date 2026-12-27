# Firebase read-only audit — status and required inputs

## Current verified repository state

- The checked repository tree on `main` contains no Firebase rules/config files matching Firebase, Realtime Database, Firestore, or Storage rules.
- The existing portal code references Firebase project `raghudigital-b685f` and Realtime Database, but repository code is not evidence of the currently deployed rules.
- No Firebase connector or authorized live Firebase read access is available in this development environment.
- No live database, authentication users, rules, or storage objects have been read or changed.

## What must be collected for a real audit

The account owner should export these from Firebase Console or provide read-only access through a properly configured secure integration:
1. Realtime Database rules JSON as currently deployed.
2. A database JSON export with all personal values removed or replaced before sharing; preserve key paths and data types.
3. Storage rules, if Firebase Storage is used.
4. Authentication provider configuration summary (provider names and enabled/disabled only; never export users' passwords or tokens).
5. A restorable backup confirmation and timestamp.

Never share service-account private keys, passwords, OTPs, access tokens, PAN/Aadhaar data, bank details, or raw customer records in chat or GitHub.

## Audit checklist

- [ ] Confirm database URL and project ID match the intended environment.
- [ ] Inspect rules for public read/write access.
- [ ] Verify each retailer can read only permitted own records.
- [ ] Verify retailers cannot write wallet balances, ledger entries, refund/recharge approvals, roles, or admin settings.
- [ ] Verify admin claims/roles are checked by trusted server code, not hidden UI controls.
- [ ] Review storage read/write paths and file size/type restrictions.
- [ ] Map existing retailer, order, wallet, recharge, and service records without changing them.
- [ ] Run a backup restore test before proposing any rules or schema migration.

## Safe next step

Use `safety-reference/src/schema-inventory.mjs` against a locally sanitized JSON export. Review the generated report for any custom key names that could still identify people before sharing. The tool is read-only and does not connect to Firebase.

Do not deploy any sample rules from this repository. A safe production ruleset depends on the actual current data paths, authentication design, and server endpoints, which have not yet been inspected.