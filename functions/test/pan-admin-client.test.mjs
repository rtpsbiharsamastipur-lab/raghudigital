import test from "node:test";
import assert from "node:assert/strict";
import { createPanAdminClient } from "../src/pan-admin-client.mjs";

const authFor = (claims = { admin: true }) => ({
  currentUser: {
    getIdTokenResult: async () => ({ claims }),
    getIdToken: async () => "firebase-id-token"
  }
});

test("requires HTTPS endpoint and authenticated admin claim", async () => {
  assert.throws(() => createPanAdminClient({ auth: authFor(), endpoint: "http://insecure.test" }));
  const client = createPanAdminClient({ auth: authFor({ admin: false }), endpoint: "https://fn.test" });
  await assert.rejects(client.verifyPan({ pan: "SNDBX0001F" }), /ADMIN_PERMISSION_REQUIRED/);
});

test("sends Firebase ID token, never provider key, and returns backend result", async () => {
  let options;
  const client = createPanAdminClient({ auth: authFor(), endpoint: "https://fn.test/verifyPanSandbox",
    fetchImpl: async (_url, init) => {
      options = init;
      return new Response(JSON.stringify({ referenceId: "SMV-123", valid: true }), { status: 200 });
    }
  });
  const result = await client.verifyPan({ pan: "SNDBX0001F", name: "Rahul Kumar" });
  assert.equal(options.headers.authorization, "Bearer firebase-id-token");
  assert.equal(options.headers.authorization.includes("sk_test"), false);
  assert.deepEqual(JSON.parse(options.body), { pan: "SNDBX0001F", name: "Rahul Kumar" });
  assert.equal(result.valid, true);
});

test("requires sign-in", async () => {
  const client = createPanAdminClient({ auth: { currentUser: null }, endpoint: "https://fn.test" });
  await assert.rejects(client.verifyPan({ pan: "SNDBX0001F" }), /ADMIN_SIGN_IN_REQUIRED/);
});
