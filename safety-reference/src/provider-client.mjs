/**
 * Generic server-side provider API adapter foundation.
 *
 * Instantiate only in trusted server code. Never bundle this module into a browser.
 * Provider-specific request/response schemas and permissions must be reviewed before
 * enabling a real service. No provider endpoint is assumed by this module.
 */

export function createProviderClient({ baseUrl, apiKey, fetchImpl = globalThis.fetch, timeoutMs = 15000 }) {
  if (typeof fetchImpl !== "function") throw new TypeError("A server fetch implementation is required.");
  if (typeof baseUrl !== "string" || !baseUrl.trim()) throw new TypeError("A provider base URL is required.");
  const base = new URL(baseUrl);
  if (base.protocol !== "https:") throw new TypeError("Provider API URLs must use HTTPS.");
  if (!apiKey || typeof apiKey !== "string") throw new TypeError("A server-side provider API key is required.");
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1000 || timeoutMs > 60000) {
    throw new RangeError("timeoutMs must be between 1000 and 60000.");
  }

  return Object.freeze({
    async request({ path, method = "POST", body, idempotencyKey }) {
      if (typeof path !== "string" || !path.startsWith("/") || path.startsWith("//")) {
        throw new TypeError("A provider-relative API path is required.");
      }
      const url = new URL(path, base);
      if (url.origin !== base.origin) throw new TypeError("Cross-origin provider paths are not allowed.");
      if (!["GET", "POST"].includes(method)) throw new TypeError("Only GET and POST are supported.");
      if (method === "GET" && body !== undefined) throw new TypeError("GET requests cannot include a body.");
      if (method === "POST" && (!idempotencyKey || typeof idempotencyKey !== "string")) {
        throw new TypeError("POST requests require an idempotency key.");
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetchImpl(url, {
          method,
          signal: controller.signal,
          headers: {
            "Accept": "application/json",
            ...(method === "POST" ? { "Content-Type": "application/json", "Idempotency-Key": idempotencyKey } : {}),
            "Authorization": `Bearer ${apiKey}`
          },
          ...(method === "POST" ? { body: JSON.stringify(body ?? {}) } : {})
        });
        const text = await response.text();
        let data = null;
        if (text) {
          try { data = JSON.parse(text); }
          catch { throw new Error("Provider returned a non-JSON response."); }
        }
        if (!response.ok) {
          const error = new Error(`Provider request failed with HTTP ${response.status}.`);
          error.status = response.status;
          throw error;
        }
        return { status: response.status, data };
      } finally {
        clearTimeout(timer);
      }
    }
  });
}
