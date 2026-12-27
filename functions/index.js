import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { defineSecret, defineString } from "firebase-functions/params";
import { onRequest } from "firebase-functions/v2/https";
import { createPanHandler } from "./src/pan-handler.mjs";

initializeApp();

const stampMitraApiKey = defineSecret("STAMPMITRA_API_KEY");
const allowedOriginsParam = defineString("PORTAL_ALLOWED_ORIGINS", { default: "" });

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
