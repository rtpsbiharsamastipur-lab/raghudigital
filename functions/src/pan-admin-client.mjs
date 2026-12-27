/**
 * Browser-side adapter for the isolated Admin PAN panel.
 * Pass the Firebase Auth instance and the deployed sandbox function URL.
 * This module never accepts or stores the StampMitra API key.
 */
export function createPanAdminClient({ auth, endpoint, fetchImpl = fetch }) {
  if (!auth || !endpoint || !/^https:\/\//i.test(endpoint)) throw new TypeError("Firebase Auth and an HTTPS function endpoint are required.");
  return {
    async verifyPan({ pan, name = "" }) {
      const user = auth.currentUser;
      if (!user) throw new Error("ADMIN_SIGN_IN_REQUIRED");
      const tokenResult = await user.getIdTokenResult(true);
      if (tokenResult.claims.admin !== true) throw new Error("ADMIN_PERMISSION_REQUIRED");
      const idToken = await user.getIdToken();
      const response = await fetchImpl(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json", "authorization": `Bearer ${idToken}` },
        body: JSON.stringify({ pan, name })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "PAN_VERIFICATION_FAILED");
      return result;
    }
  };
}
