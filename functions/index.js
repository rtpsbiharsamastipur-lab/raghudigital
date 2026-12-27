import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getDatabase } from "firebase-admin/database";
import { applyWalletMutation } from "./src/wallet-core.mjs";
import { validateRetailerProvisionInput, createWalletIfMissing } from "./src/retailer-core.mjs";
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
 * Authenticated portal API. Retailer identity comes only from verified custom claims.
 * Wallet writes are admin-only and atomic within one retailer wallet node.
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
      res.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
      res.set("Access-Control-Allow-Headers", "Authorization, Content-Type");
      res.set("Access-Control-Max-Age", "600");
      res.set("Vary", "Origin");
      return res.status(204).end();
    }
    if (!["GET", "POST"].includes(req.method)) return sendJson(res, 405, { error: "METHOD_NOT_ALLOWED" }, origin, allowedOrigins);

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
    if (path === "/health" && req.method === "GET") {
      return sendJson(res, 200, { status: "ok", auth: "verified", walletMutations: "staging-schema-required" }, origin, allowedOrigins);
    }

    if (path === "/admin/retailers" && req.method === "GET") {
      if (decoded.admin !== true) return sendJson(res, 403, { error: "ADMIN_REQUIRED" }, origin, allowedOrigins);
      const pageToken = typeof req.query?.pageToken === "string" ? req.query.pageToken : undefined;
      try {
        const page = await getAuth().listUsers(1000, pageToken);
        const { toRetailerAdminRecord } = await import("./src/retailer-core.mjs");
        const retailers = page.users.map(toRetailerAdminRecord).filter(Boolean);
        return sendJson(res, 200, {
          retailers,
          nextPageToken: page.pageToken || null
        }, origin, allowedOrigins);
      } catch {
        return sendJson(res, 500, { error: "RETAILER_LIST_FAILED" }, origin, allowedOrigins);
      }
    }

    if (path === "/admin/retailers/provision" && req.method === "POST") {
      if (decoded.admin !== true) return sendJson(res, 403, { error: "ADMIN_REQUIRED" }, origin, allowedOrigins);
      let input;
      try { input = validateRetailerProvisionInput(req.body); }
      catch (error) { return sendJson(res, 400, { error: error.message || "INVALID_RETAILER_DETAILS" }, origin, allowedOrigins); }
      let created;
      try {
        created = await getAuth().createUser({ email: input.email, displayName: input.displayName, disabled: true });
        await getAuth().setCustomUserClaims(created.uid, { retailerId: input.retailerId });
        const walletRef = getDatabase().ref(`wallets/${input.retailerId}`);
        const walletResult = await walletRef.transaction(current =>
          createWalletIfMissing(current, input.retailerId, new Date().toISOString()),
          undefined,
          false
        );
        if (!walletResult.committed) {
          await getAuth().deleteUser(created.uid);
          return sendJson(res, 409, { error: "RETAILER_WALLET_ALREADY_EXISTS" }, origin, allowedOrigins);
        }
        return sendJson(res, 201, {
          success: true, retailerId: input.retailerId, uid: created.uid,
          status: "PENDING_ACTIVATION",
          walletInitialized: true,
          message: "Account created disabled with a zero-balance wallet. Set a password and activate it through the approved admin onboarding process."
        }, origin, allowedOrigins);
      } catch (error) {
        if (created?.uid) { try { await getAuth().deleteUser(created.uid); } catch {} }
        const code = error?.code === "auth/email-already-exists" ? 409 : 500;
        return sendJson(res, code, { error: code === 409 ? "EMAIL_ALREADY_REGISTERED" : "RETAILER_PROVISION_FAILED" }, origin, allowedOrigins);
      }
    }

    const activationMatch = path.match(/^\/admin\/retailers\/([A-Za-z0-9_-]{3,64})\/([A-Za-z0-9_-]{1,128})\/activate$/);
    if (activationMatch && req.method === "POST") {
      if (decoded.admin !== true) return sendJson(res, 403, { error: "ADMIN_REQUIRED" }, origin, allowedOrigins);
      const retailerId = activationMatch[1];
      const uid = activationMatch[2];
      try {
        const user = await getAuth().getUser(uid);
        const { validateRetailerActivationTarget } = await import("./src/retailer-core.mjs");
        validateRetailerActivationTarget(user, retailerId);
        await getAuth().updateUser(uid, { disabled: false });
        return sendJson(res, 200, { success: true, retailerId, uid, status: "ACTIVE" }, origin, allowedOrigins);
      } catch (error) {
        const status = error?.code === "auth/user-not-found" ? 404 : 409;
        return sendJson(res, status, { error: error?.message || "RETAILER_ACTIVATION_FAILED" }, origin, allowedOrigins);
      }
    }

    const walletMatch = path.match(/^\/admin\/wallets\/([A-Za-z0-9_-]{1,100})\/mutate$/);
    if (walletMatch && req.method === "POST") {
      if (decoded.admin !== true) return sendJson(res, 403, { error: "ADMIN_REQUIRED" }, origin, allowedOrigins);
      const retailerId = walletMatch[1];
      const body = req.body && typeof req.body === "object" ? req.body : {};
      const command = {
        amountPaise: body.amountPaise,
        type: body.type,
        idempotencyKey: body.idempotencyKey,
        actorUid: decoded.uid,
        actorRole: "admin",
        referenceId: body.referenceId,
        at: new Date().toISOString()
      };
      if (typeof command.idempotencyKey !== "string" || !/^[A-Za-z0-9_-]{8,100}$/.test(command.idempotencyKey)) {
        return sendJson(res, 400, { error: "INVALID_IDEMPOTENCY_KEY" }, origin, allowedOrigins);
      }
      try {
        const walletRef = getDatabase().ref(`wallets/${retailerId}`);
        const result = await walletRef.transaction(current => {
          if (current === null) return;
          try { return applyWalletMutation(current, command).state; }
          catch { return; }
        }, undefined, false);
        if (!result.committed) return sendJson(res, 409, { error: "WALLET_TRANSACTION_REJECTED" }, origin, allowedOrigins);
        const saved = result.snapshot.val();
        const prior = saved.idempotency?.[command.idempotencyKey];
        const ledger = Array.isArray(saved.ledger) ? saved.ledger : Object.values(saved.ledger || {});
        return sendJson(res, 200, {
          success: true,
          replayed: Boolean(prior && prior.entry && prior.entry.at !== command.at),
          balancePaise: saved.balancePaise,
          entry: prior?.entry || ledger[ledger.length - 1] || null
        }, origin, allowedOrigins);
      } catch {
        return sendJson(res, 500, { error: "WALLET_TRANSACTION_FAILED" }, origin, allowedOrigins);
      }
    }

    if (path === "/retailer/wallet" && req.method === "GET") {
      if (decoded.admin === true) return sendJson(res, 403, { error: "RETAILER_TOKEN_REQUIRED" }, origin, allowedOrigins);
      if (typeof decoded.retailerId !== "string" || !decoded.retailerId) {
        return sendJson(res, 403, { error: "RETAILER_CLAIM_REQUIRED" }, origin, allowedOrigins);
      }
      try {
        const snapshot = await getDatabase().ref(`wallets/${decoded.retailerId}`).get();
        if (!snapshot.exists()) return sendJson(res, 404, { error: "WALLET_NOT_FOUND" }, origin, allowedOrigins);
        const wallet = snapshot.val();
        const ledger = Array.isArray(wallet.ledger) ? wallet.ledger : Object.values(wallet.ledger || {});
        return sendJson(res, 200, { balancePaise: wallet.balancePaise ?? 0, ledger }, origin, allowedOrigins);
      } catch {
        return sendJson(res, 500, { error: "WALLET_READ_FAILED" }, origin, allowedOrigins);
      }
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
