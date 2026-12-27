const FIREBASE_SDK = "https://www.gstatic.com/firebasejs/11.10.0";
let appPromise;
export function isPortalConfigured(config = globalThis.PORTAL_CONFIG) {
  const f=config?.firebase, url=config?.apiBaseUrl;
  return Boolean(f && ["apiKey","authDomain","projectId","appId"].every(k =>
    typeof f[k]==="string" && f[k].trim() && !f[k].startsWith("REPLACE_")) &&
    typeof url==="string" && /^https:\/\//i.test(url) && !url.includes("REPLACE_WITH"));
}
export async function getPortalAuth(config = globalThis.PORTAL_CONFIG) {
  if (!isPortalConfigured(config)) throw new Error("FIREBASE_PORTAL_CONFIG_MISSING");
  if (!appPromise) appPromise=(async()=>{
    const [{initializeApp,getApps},{getAuth}] = await Promise.all([
      import(FIREBASE_SDK+"/firebase-app.js"), import(FIREBASE_SDK+"/firebase-auth.js")
    ]);
    const app=getApps().find(x=>x.name==="raghu-portal") || initializeApp(config.firebase,"raghu-portal");
    return getAuth(app);
  })();
  return appPromise;
}
export async function signInPortal(email,password){
  const auth=await getPortalAuth();
  const [{signInWithEmailAndPassword,getIdToken,signOut}] = await Promise.all([
    import(FIREBASE_SDK+"/firebase-auth.js")
  ]);
  const credential=await signInWithEmailAndPassword(auth,email,password);
  return {user:credential.user,getIdToken:()=>getIdToken(credential.user),signOut:()=>signOut(auth)};
}
export async function currentPortalIdToken(){
  const auth=await getPortalAuth();
  const {onAuthStateChanged,getIdToken}=await import(FIREBASE_SDK+"/firebase-auth.js");
  const user=auth.currentUser || await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>{unsubscribe();resolve(null)},8000);
    const unsubscribe=onAuthStateChanged(auth,u=>{clearTimeout(timer);unsubscribe();resolve(u)},reject);
  });
  if(!user) throw new Error("AUTH_REQUIRED");
  return getIdToken(user);
}
