import test from "node:test";
import assert from "node:assert/strict";
import { createProviderClient } from "../src/provider-client.mjs";

const base = { baseUrl: "https://api.example.test/v1/", apiKey: "test-secret" };

test("POST sends server key and idempotency key to the configured origin", async () => {
  let captured;
  const client = createProviderClient({
    ...base,
    fetchImpl: async (url, options) => {
      captured = { url: String(url), options };
      return new Response('{"accepted":true}', { status: 200 });
    }
  });
  const result = await client.request({ path: "/orders", body: { ref: "demo" }, idempotencyKey: "request-1" });
  assert.equal(result.data.accepted, true);
  assert.equal(captured.options.headers.Authorization, "Bearer test-secret");
  assert.equal(captured.options.headers["Idempotency-Key"], "request-1");
  assert.equal(new URL(captured.url).origin, "https://api.example.test");
});

test("rejects non-HTTPS base URLs and cross-origin paths", async () => {
  assert.throws(() => createProviderClient({ ...base, baseUrl: "http://api.example.test" }), /HTTPS/);
  const client = createProviderClient({ ...base, fetchImpl: async () => new Response("{}") });
  await assert.rejects(client.request({ path: "//evil.test/steal", method: "GET" }), /relative API path/);
});

test("POST requires an idempotency key and provider errors do not expose response body", async () => {
  const client = createProviderClient({
    ...base,
    fetchImpl: async () => new Response('{"secret":"do-not-leak"}', { status: 500 })
  });
  await assert.rejects(client.request({ path: "/submit", body: {} }), /idempotency key/);
  await assert.rejects(
    client.request({ path: "/submit", body: {}, idempotencyKey: "req-2" }),
    (error) => error.status === 500 && !error.message.includes("do-not-leak")
  );
});
