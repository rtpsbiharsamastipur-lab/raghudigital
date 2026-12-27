import { signInPortal, isPortalConfigured } from "/js/firebase-auth.mjs";
import { createPortalApi } from "/js/portal-api.mjs";
const form=document.getElementById("loginForm"), status=document.getElementById("status"), button=document.getElementById("loginButton");
if(!isPortalConfigured()) status.textContent="Firebase config अभी सेट नहीं है। Admin से configuration पूरा करवाएँ; अभी Login disabled है।";
form.addEventListener("submit",async event=>{
 event.preventDefault();
 if(!isPortalConfigured()){status.textContent="Firebase config missing. Login नहीं किया गया।";return;}
 button.disabled=true;status.textContent="Firebase Authentication से जाँच हो रही है…";
 try{
  const email=document.getElementById("email").value.trim(), password=document.getElementById("password").value;
  const session=await signInPortal(email,password);
  const api=createPortalApi({baseUrl:window.PORTAL_CONFIG.apiBaseUrl,getIdToken:session.getIdToken});
  const identity=await api.retailerSession();
  if(identity.role!=="retailer"){await session.signOut();throw new Error("RETAILER_ACCOUNT_REQUIRED");}
  sessionStorage.setItem("portalRetailerSession","authenticated");
  status.textContent="Login सफल। Retailer ID: "+identity.retailerId;
  window.location.assign("/retailer-dashboard-preview.html");
 }catch(error){
  status.textContent=error.code==="auth/invalid-credential"?"Email या Password सही नहीं है।":error.message==="RETAILER_ACCOUNT_REQUIRED"?"यह Retailer Account नहीं है। Admin Login का उपयोग करें.":"Login असफल: "+(error.message||"AUTH_ERROR");
 }finally{button.disabled=false;}
});
