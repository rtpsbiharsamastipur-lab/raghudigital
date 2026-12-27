import { applicationDefault, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

const uid = process.argv[2];
if (!uid || !process.env.GCLOUD_PROJECT || process.env.CONFIRM_ADMIN_UID !== uid) {
  console.error("Usage: GCLOUD_PROJECT=<staging-project> CONFIRM_ADMIN_UID=<uid> node scripts/set-admin-claim.mjs <uid>");
  process.exit(2);
}
initializeApp({ credential: applicationDefault(), projectId: process.env.GCLOUD_PROJECT });
const auth = getAuth();
const user = await auth.getUser(uid);
const claims = { ...(user.customClaims || {}), admin: true };
await auth.setCustomUserClaims(uid, claims);
console.log(`Admin claim set for UID ${uid} in project ${process.env.GCLOUD_PROJECT}. User must sign in again to refresh ID token.`);
