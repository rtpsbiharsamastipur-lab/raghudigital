import { createPortalApi } from "/js/portal-api.mjs";
import { currentPortalIdToken, isPortalConfigured } from "/js/firebase-auth.mjs";
const status=document.getElementById("retailerApiMessage");
if(isPortalConfigured()){
  window.PORTAL_API_CONFIG={baseUrl:window.PORTAL_CONFIG.apiBaseUrl};
  window.portalGetIdToken=currentPortalIdToken;
  if(status) status.textContent="Firebase config loaded. Admin must sign in before connecting.";
}
