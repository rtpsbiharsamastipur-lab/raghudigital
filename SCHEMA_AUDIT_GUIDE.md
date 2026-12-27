# Read-only Firebase export schema audit

This is a structural inspection aid only. It does not connect to Firebase and does not change data.

## Safe procedure

1. Use the Firebase Console export function only if the account owner chooses to do so.
2. Keep the original export private and unchanged. Do not upload it to GitHub.
3. Remove or replace all customer/retailer values before sharing any sample. Never share passwords, OTPs, API keys, access tokens, Aadhaar numbers, PAN numbers, bank details, or identity documents.
4. Run the inventory against a local JSON export from the `safety-reference` directory:

```sh
node --input-type=module -e "import fs from 'node:fs'; import { inventoryJsonText } from './src/schema-inventory.mjs'; const raw=fs.readFileSync(process.argv[1],'utf8'); console.log(JSON.stringify(inventoryJsonText(raw),null,2));" ./sanitized-export.json
```

5. The output lists paths, types, object key names, and array counts/sample shapes. It intentionally omits scalar values. Review key names too before sharing because custom keys may themselves contain personal data.
6. Compare the structure with the existing portal's read/write paths and design a migration only after a verified backup and restore test.

## Limitations

Array shape sampling examines at most the first three items and recursively describes the first item only. This is a quick inventory, not a full data-quality, permission, or financial reconciliation audit. No production Firebase credentials or live data are accessed by this tool.
