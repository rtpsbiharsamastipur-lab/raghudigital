import { createPortalApi } from "/js/portal-api.mjs";
import { signInPortal, isPortalConfigured } from "/js/firebase-auth.mjs";
const $=id=>document.getElementById(id);
let session=null,api=null;
function message(text,error=false){const el=$("retailerApiMessage");if(el){el.textContent=text;el.style.color=error?"#b42318":"";}}
if(!isPortalConfigured()) message("Firebase web config और deployed API URL configure नहीं हैं। कोई live request नहीं भेजी जाएगी।",true);
$("adminSignIn")?.addEventListener("click",async()=>{
 const btn=$("adminSignIn");btn.disabled=true;
 try{
  if(!isPortalConfigured()) throw new Error("FIREBASE_PORTAL_CONFIG_MISSING");
  session=await signInPortal($("adminEmail").value.trim(),$("adminPassword").value);
  $("adminPassword").value="";
  api=createPortalApi({baseUrl:window.PORTAL_CONFIG.apiBaseUrl,getIdToken:session.getIdToken});
  const identity=await api.adminSession();
  message("Admin authenticated: "+identity.uid+". अब Connect Secure Admin API दबाएँ।");
 }catch(e){session=null;api=null;message("Admin sign-in failed: "+(e.message||"AUTH_ERROR"),true);}
 finally{btn.disabled=false;}
});
$("connectRetailerApi")?.addEventListener("click",async()=>{
 const btn=$("connectRetailerApi");btn.disabled=true;
 try{
  if(!api) throw new Error("ADMIN_SIGN_IN_REQUIRED");
  await api.adminSession();
  await loadRetailers();
 }catch(e){message("Secure API connection failed: "+(e.message||"API_ERROR"),true);}
 finally{btn.disabled=false;}
});
async function loadRetailers(){
 const data=await api.listRetailers();
 const body=$("retailerRows");body.replaceChildren();
 for(const r of data.retailers||[]){
  const tr=document.createElement("tr"),who=document.createElement("td"),name=document.createElement("b"),id=document.createElement("small");
  name.textContent=r.displayName||"Unnamed Retailer";id.textContent=r.retailerId;who.append(name,document.createElement("br"),id);
  const email=document.createElement("td");email.textContent=r.email||"";
  const state=document.createElement("td");state.textContent=r.status||"PENDING";
  const action=document.createElement("td");
  if(r.status!=="ACTIVE"){const b=document.createElement("button");b.type="button";b.className="admin-btn secondary";b.textContent="Activate";b.addEventListener("click",async()=>{b.disabled=true;try{await api.activateRetailer(r.retailerId,r.uid);await loadRetailers();message("Retailer activated.");}catch(e){message("Activation failed: "+e.message,true);b.disabled=false;}});action.append(b);}
  tr.append(who,email,state,action);body.append(tr);
 }
 $("retailerApiStatus").textContent="Connected · Authenticated Admin";
 message("Verified Admin API से "+(data.retailers||[]).length+" retailer records मिले।");
}
window.submitRetailerProvision=async function(event){
 event.preventDefault();
 if(!api){message("पहले Admin Sign In और API Connect करें।",true);return;}
 const form=event.target,btn=form.querySelector('button[type="submit"]');btn.disabled=true;
 try{
  const result=await api.provisionRetailer({retailerId:$("demoRetailerId").value.trim(),displayName:$("demoRetailerName").value.trim(),email:$("demoRetailerEmail").value.trim()});
  form.reset();await loadRetailers();message("Pending Retailer बनाया गया: "+result.retailerId+". Account password reset/invite प्रक्रिया अभी अलग से configure करनी होगी।");
 }catch(e){message("Retailer create नहीं हुआ: "+e.message,true);}
 finally{btn.disabled=false;}
};
