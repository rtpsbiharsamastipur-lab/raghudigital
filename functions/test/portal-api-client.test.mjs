import test from "node:test";
import assert from "node:assert/strict";
import { createPortalApi } from "../../public/js/portal-api.mjs";

test("portal client sends Firebase ID token and safe no-store request", async () => {
  let captured;
  const api = createPortalApi({
    baseUrl: "https://example.cloudfunctions.net/portalApi/",
    getIdToken: async () => "firebase-id-token",
    fetchImpl: async (url, options) => {
      captured = { url, options };
      return { ok: true, status: 200, json: async () => ({ authenticated: true, role: "admin" }) };
    }
  });
  const result = await api.adminSession();
  assert.deepEqual(result, { authenticated: true, role: "admin" });
  assert.equal(captured.url, "https://example.cloudfunctions.net/portalApi/admin/session");
  assert.equal(captured.options.headers.Authorization, "Bearer firebase-id-token");
  assert.equal(captured.options.cache, "no-store");
  assert.equal(captured.options.credentials, "omit");
});

test("portal client serializes admin provisioning and pagination", async () => {
  const calls = [];
  const api = createPortalApi({
    baseUrl: "https://example.test/api",
    getIdToken: async () => "token",
    fetchImpl: async (url, options) => {
      calls.push({ url, options });
      return { ok: true, status: 200, json: async () => ({ success: true }) };
    }
  });
  await api.listRetailers("next token");
  await api.provisionRetailer({ retailerId: "retailer_003", email: "shop@example.com", displayName: "Shop" });
  assert.match(calls[0].url, /pageToken=next\+token/);
  assert.equal(calls[1].options.method, "POST");
  assert.deepEqual(JSON.parse(calls[1].options.body), {
    retailerId: "retailer_003", email: "shop@example.com", displayName: "Shop"
  });
});

test("portal client exposes API errors without hiding status", async () => {
  const api = createPortalApi({
    baseUrl: "https://example.test/api",
    getIdToken: async () => "token",
    fetchImpl: async () => ({ ok: false, status: 403, json: async () => ({ error: "ADMIN_REQUIRED" }) })
  });
  await assert.rejects(api.listRetailers(), error => error.message === "ADMIN_REQUIRED" && error.status === 403);
});

test("portal client rejects insecure base URL and missing token", async () => {
  assert.throws(() => createPortalApi({ baseUrl: "http://example.test", getIdToken: async () => "x" }), /HTTPS_BASE_URL_REQUIRED/);
  const api = createPortalApi({ baseUrl: "https://example.test", getIdToken: async () => null, fetchImpl: async () => { throw new Error("must not fetch"); } });
  await assert.rejects(api.adminSession(), /AUTH_REQUIRED/);
});
