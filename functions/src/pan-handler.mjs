const PAN_PATTERN = /^[A-Z]{5}[0-9]{4}[A-Z]$/;

function json(status, body, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers }
  });
}

export function createPanHandler({ apiKey, verifyAdminToken, fetchImpl = fetch, allowedOrigins = [] }) {
  if (typeof verifyAdminToken !== "function") throw new TypeError("An admin token verifier is required.");
  return async function handle(request) {
    const origin = request.headers.get("origin") || "";
    if (origin && !allowedOrigins.includes(origin)) return json(403, { error: "ORIGIN_NOT_ALLOWED" });
    if (request.method === "OPTIONS") {
      if (!origin || !allowedOrigins.includes(origin)) return json(403, { error: "ORIGIN_NOT_ALLOWED" });
      return new Response(null, { status: 204, headers: {
        "access-control-allow-origin": origin,
        "access-control-allow-methods": "POST, OPTIONS",
        "access-control-allow-headers": "Authorization, Content-Type",
        "access-control-max-age": "600",
        "vary": "Origin"
      }});
    }
    if (request.method !== "POST") return json(405, { error: "METHOD_NOT_ALLOWED" }, { allow: "POST, OPTIONS" });
    const cors = origin ? { "access-control-allow-origin": origin, "vary": "Origin" } : {};
    const authorization = request.headers.get("authorization") || "";
    const match = authorization.match(/^Bearer\s+(.+)$/i);
    if (!match) return json(401, { error: "AUTH_REQUIRED" }, cors);
    let claims;
    try { claims = await verifyAdminToken(match[1]); }
    catch { return json(401, { error: "AUTH_INVALID" }, cors); }
    if (!claims || claims.admin !== true) return json(403, { error: "ADMIN_REQUIRED" }, cors);
    if (!apiKey || !apiKey.startsWith("sk_test_")) return json(503, { error: "SANDBOX_KEY_NOT_CONFIGURED" }, cors);

    let input;
    try { input = await request.json(); }
    catch { return json(400, { error: "INVALID_JSON" }, cors); }
    if (!input || typeof input !== "object" || Array.isArray(input)) return json(400, { error: "INVALID_BODY" }, cors);
    const pan = typeof input.pan === "string" ? input.pan.replace(/\s+/g, "").toUpperCase() : "";
    const name = typeof input.name === "string" ? input.name.trim() : "";
    if (!PAN_PATTERN.test(pan)) return json(400, { error: "INVALID_PAN_FORMAT" }, cors);
    if (name.length > 256) return json(400, { error: "NAME_TOO_LONG" }, cors);

    try {
      const upstream = await fetchImpl("https://api-b2b.stampmitra.in/v1/verify/pan", {
        method: "POST",
        headers: {
          "authorization": `Bearer ${apiKey}`,
          "content-type": "application/json",
          "accept": "application/json",
          "idempotency-key": crypto.randomUUID()
        },
        body: JSON.stringify({ pan, ...(name ? { name } : {}) }),
        signal: AbortSignal.timeout(15000)
      });
      const payload = await upstream.json().catch(() => null);
      if (!upstream.ok) {
        return json(upstream.status === 402 ? 503 : upstream.status >= 500 ? 502 : upstream.status,
          { error: "PROVIDER_REQUEST_FAILED", providerStatus: upstream.status,
            providerCode: payload?.error?.code || null }, cors);
      }
      if (!payload || typeof payload.valid !== "boolean" || typeof payload.referenceId !== "string") {
        return json(502, { error: "INVALID_PROVIDER_RESPONSE" }, cors);
      }
      return json(200, {
        referenceId: payload.referenceId,
        valid: payload.valid,
        panStatus: typeof payload.panStatus === "string" ? payload.panStatus : null,
        registeredName: typeof payload.registeredName === "string" ? payload.registeredName : null,
        nameMatchResult: typeof payload.nameMatchResult === "string" ? payload.nameMatchResult : null,
        nameMatchScore: payload.nameMatchScore ?? null
      }, cors);
    } catch {
      return json(502, { error: "PROVIDER_UNAVAILABLE" }, cors);
    }
  };
}
