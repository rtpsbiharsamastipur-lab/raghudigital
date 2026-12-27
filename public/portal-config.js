/**
 * Public Firebase web configuration template.
 * Replace placeholders with Firebase Console > Project settings > Your apps.
 * These values identify the web app; never put service-account keys or provider secrets here.
 */
window.PORTAL_CONFIG = Object.freeze({
  firebase: {
    apiKey: "REPLACE_WITH_FIREBASE_WEB_API_KEY",
    authDomain: "REPLACE_WITH_PROJECT.firebaseapp.com",
    projectId: "REPLACE_WITH_FIREBASE_PROJECT_ID",
    appId: "REPLACE_WITH_FIREBASE_WEB_APP_ID"
  },
  apiBaseUrl: "https://asia-south1-REPLACE_WITH_PROJECT.cloudfunctions.net/portalApi"
});
