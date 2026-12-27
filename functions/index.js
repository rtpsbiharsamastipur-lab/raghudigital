import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getDatabase } from "firebase-admin/database";
import { defineSecret, defineString } from "firebase-functions/params";
import { onRequest } from "firebase-functions/v2/https";
import { createPanHandler } from "./src/pan-handler.mjs";

initializeApp();

const stampMitraApiKey = defineSecret("STAMPMITRA_API_KEY");
const allowedOriginsParam = defineString("PORTAL_ALLOWED_ORIGINS", { default: "" });

function sendJson(res, status, body, origin, allowedOrigins) {
  if (origin && allowedOrigins.includes(origin)) {
    res.set("Access-Control-Allow-Origin", origin);
    res.set("Vary", "Origin");
  }
  res.set("Cache-Control", "no-store");
  return res.status(status).json(body);
}

async function authenticate(req) {
  const match = String(req.headers.authorization || "").match(/^Bearer\s+(.+)$/i);
  if (!match) return { error: [401, "AUTH_REQUIRED"] };
  try {
    const decoded = await getAuth().verifyIdToken(match[1]);
    return { decoded };
  } catch {
    return { error: [401, "AUTH_INVALID"] };
  }
}

/**
 * Read-only authenticated API foundation.
 * Retailer identity is taken only from verified Firebase custom claims.
 * No client-provided UID/retailer ID is trusted and no wallet data is mutated.
 */
export const portalApi = onRequest(
  { region: "asia-south1", cors: false, maxInstances: 3, timeoutSeconds: 15 },
  async (req, res) => {
    const allowedOrigins = allowedOriginsParam.value().split(",").map(v => v.trim()).filter(Boolean);
    const origin = req.get("origin") || "";
    if (origin && !allowedOrigins.includes(origin)) return sendJson(res, 403, { error: "ORIGIN_NOT_ALLOWED" }, "", allowedOrigins);
    if (req.method === "OPTIONS") {
      if (!origin || !allowedOrigins.includes(origin)) return res.status(403).end();
      res.set("Access-Control-Allow-Origin", origin);
      res.set("Access-Control-Allow-Methods", "GET, OPTIONS");
      res.set("Access-Control-Allow-Headers", "Authorization, Content-Type");
      res.set("Access-Control-Max-Age", "600");
      res.set("Vary", "Origin");
      return res.status(204).end();
    }
    if (req.method !== "GET") return sendJson(res, 405, { error: "METHOD_NOT_ALLOWED" }, origin, allowedOrigins);

    const auth = await authenticate(req);
    if (auth.error) return sendJson(res, auth.error[0], { error: auth.error[1] }, origin, allowedOrigins);
    const decoded = auth.decoded;
    const path = String(req.path || "/").replace(/\/+$/, "") || "/";

    if (path === "/admin/session") {
      if (decoded.admin !== true) return sendJson(res, 403, { error: "ADMIN_REQUIRED" }, origin, allowedOrigins);
      return sendJson(res, 200, { authenticated: true, role: "admin", uid: decoded.uid }, origin, allowedOrigins);
    }
    if (path === "/retailer/session") {
      if (decoded.admin === true) return sendJson(res, 200, { authenticated: true, role: "admin", uid: decoded.uid }, origin, allowedOrigins);
      if (typeof decoded.retailerId !== "string" || !decoded.retailerId) {
        return sendJson(res, 403, { error: "RETAILER_CLAIM_REQUIRED" }, origin, allowedOrigins);
      }
      return sendJson(res, 200, { authenticated: true, role: "retailer", uid: decoded.uid, retailerId: decoded.retailerId }, origin, allowedOrigins);
    }
    if (path === "/health") {
      return sendJson(res, 200, { status: "ok", auth: "verified", walletMutations: "not-enabled" }, origin, allowedOrigins);
    }
    return sendJson(res, 404, { error: "NOT_FOUND" }, origin, allowedOrigins);
  }
);

export const verifyPanSandbox = onRequest(
  { region: "asia-south1", secrets: [stampMitraApiKey], cors: false, maxInstances: 3, timeoutSeconds: 20 },
  async (req, res) => {
    const allowedOrigins = allowedOriginsParam.value().split(",").map(value => value.trim()).filter(Boolean);
    const handler = createPanHandler({
      apiKey: stampMitraApiKey.value(),
      allowedOrigins,
      verifyAdminToken: async token => {
        const decoded = await getAuth().verifyIdToken(token);
        return { admin: decoded.admin === true };
      }
    });
    const response = await handler(new Request(`https://function.local${req.url}`, {
      method: req.method,
      headers: req.headers,
      body: ["GET", "HEAD"].includes(req.method) ? undefined : JSON.stringify(req.body ?? {})
    }));
    res.status(response.status);
    response.headers.forEach((value, key) => res.set(key, value));
    if (response.status === 204) return res.end();
    return res.send(await response.text());
  }
);
