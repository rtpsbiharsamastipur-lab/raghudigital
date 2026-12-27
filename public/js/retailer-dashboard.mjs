import { getPortalAuth, currentPortalIdToken } from "/js/firebase-auth.mjs";
import { createPortalApi } from "/js/portal-api.mjs";
const $=id=>document.getElementById(id);
let auth;
try{
 auth=await getPortalAuth();
 const api=createPortalApi({baseUrl:window.PORTAL_CONFIG.apiBaseUrl,getIdToken:currentPortalIdToken});
 const identity=await api.retailerSession();
 if(identity.role!=="retailer") throw new Error("RETAILER_ACCOUNT_REQUIRED");
 const wallet=await api.retailerWallet();
 $("balance").textContent="₹"+(Number(wallet.balancePaise||0)/100).toLocaleString("en-IN",{minimumFractionDigits:2,maximumFractionDigits:2});
 $("identity").textContent="Retailer ID: "+identity.retailerId;
 $("status").textContent="Verified server-side session. Ledger entries: "+(wallet.ledger||[]).length;
}catch(e){$("balance").textContent="—";$("status").textContent="Dashboard load failed: "+(e.message||"AUTH_ERROR");}
$("logout").addEventListener("click",async()=>{
 try{const {signOut}=await import("https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js");await signOut(auth);}
 finally{window.location.assign("/retailer-login-preview.html");}
});
