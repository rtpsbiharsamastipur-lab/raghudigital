import test from "node:test";
import assert from "node:assert/strict";
import { createPanHandler } from "../src/pan-handler.mjs";

const make = (overrides = {}) => createPanHandler({
  apiKey: "sk_test_unit",
  verifyAdminToken: async token => token === "good" ? { admin: true } : { admin: false },
  fetchImpl: async () => new Response(JSON.stringify({ referenceId: "SMV-TEST-123", valid: true, panStatus: "VALID" }), { status: 200 }),
  allowedOrigins: ["https://portal.example.test"],
  ...overrides
});
const request = (body, token = "good", origin = "https://portal.example.test") => new Request("https://fn.test/verifyPanSandbox", {
  method: "POST", headers: { authorization: `Bearer ${token}`, origin, "content-type": "application/json" }, body: JSON.stringify(body)
});

test("rejects missing auth and non-admin users", async () => {
  const handler = make();
  assert.equal((await handler(request({ pan: "SNDBX0001F" }, ""))).status, 401);
  assert.equal((await handler(request({ pan: "SNDBX0001F" }, "not-admin"))).status, 403);
});

test("rejects unapproved origins and malformed PAN without provider call", async () => {
  let calls = 0;
  const handler = make({ fetchImpl: async () => { calls++; return new Response("{}"); } });
  assert.equal((await handler(request({ pan: "SNDBX0001F" }, "good", "https://evil.test"))).status, 403);
  assert.equal((await handler(request({ pan: "bad" }))).status, 400);
  assert.equal(calls, 0);
});

test("normalizes PAN, forwards optional name and returns minimal result", async () => {
  let sent;
  const handler = make({ fetchImpl: async (_url, options) => {
    sent = JSON.parse(options.body);
    return new Response(JSON.stringify({ referenceId: "SMV-TEST-123", valid: true, panStatus: "VALID", registeredName: "TEST USER" }), { status: 200 });
  }});
  const response = await handler(request({ pan: " sndbx0001f ", name: " Rahul Kumar " }));
  assert.equal(response.status, 200);
  assert.deepEqual(sent, { pan: "SNDBX0001F", name: "Rahul Kumar" });
  const data = await response.json();
  assert.equal(data.valid, true);
  assert.equal(data.registeredName, "TEST USER");
});

test("fails closed if a live key is supplied to the sandbox function", async () => {
  const handler = make({ apiKey: "sk_live_not-allowed" });
  assert.equal((await handler(request({ pan: "SNDBX0001F" }))).status, 503);
});

test("does not expose provider response body on errors", async () => {
  const handler = make({ fetchImpl: async () => new Response('{"secret":"hidden"}', { status: 500 }) });
  const response = await handler(request({ pan: "SNDBX0001F" }));
  assert.equal(response.status, 502);
  assert.equal((await response.text()).includes("hidden"), false);
});
