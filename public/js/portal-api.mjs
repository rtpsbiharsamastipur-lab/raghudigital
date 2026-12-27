const DEFAULT_HEADERS = Object.freeze({ "Content-Type": "application/json" });

export function createPortalApi({ baseUrl, getIdToken, fetchImpl = globalThis.fetch }) {
  if (typeof baseUrl !== "string" || !/^https:\/\//i.test(baseUrl)) {
    throw new TypeError("HTTPS_BASE_URL_REQUIRED");
  }
  if (typeof getIdToken !== "function") throw new TypeError("TOKEN_PROVIDER_REQUIRED");
  if (typeof fetchImpl !== "function") throw new TypeError("FETCH_REQUIRED");
  const root = baseUrl.replace(/\/+$/, "");

  async function request(path, { method = "GET", body, query } = {}) {
    const token = await getIdToken();
    if (typeof token !== "string" || !token.trim()) throw new Error("AUTH_REQUIRED");
    const url = new URL(root + path);
    if (query) for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") url.searchParams.set(key, String(value));
    }
    const response = await fetchImpl(url.toString(), {
      method,
      headers: { ...DEFAULT_HEADERS, Authorization: `Bearer ${token}` },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
      credentials: "omit"
    });
    let data = {};
    try { data = await response.json(); } catch {}
    if (!response.ok) {
      const error = new Error(data.error || `HTTP_${response.status}`);
      error.status = response.status;
      error.data = data;
      throw error;
    }
    return data;
  }

  return Object.freeze({
    adminSession: () => request("/admin/session"),
    listRetailers: pageToken => request("/admin/retailers", { query: { pageToken } }),
    provisionRetailer: input => request("/admin/retailers/provision", { method: "POST", body: input }),
    activateRetailer: (retailerId, uid) => request(
      `/admin/retailers/${encodeURIComponent(retailerId)}/${encodeURIComponent(uid)}/activate`,
      { method: "POST", body: {} }
    ),
    mutateWallet: (retailerId, command) => request(
      `/admin/wallets/${encodeURIComponent(retailerId)}/mutate`,
      { method: "POST", body: command }
    ),
    retailerSession: () => request("/retailer/session"),
    retailerWallet: () => request("/retailer/wallet")
  });
}
