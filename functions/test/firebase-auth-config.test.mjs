import test from "node:test";
import assert from "node:assert/strict";
import { isPortalConfigured } from "../../public/js/firebase-auth.mjs";

test("Firebase adapter rejects missing and placeholder configuration",()=>{
  assert.equal(isPortalConfigured({}),false);
  assert.equal(isPortalConfigured({firebase:{apiKey:"REPLACE_X",authDomain:"x",projectId:"x",appId:"x"},apiBaseUrl:"https://x"}),false);
});
test("Firebase adapter accepts public web config and HTTPS API URL",()=>{
  assert.equal(isPortalConfigured({firebase:{apiKey:"public-key",authDomain:"demo.firebaseapp.com",projectId:"demo",appId:"1:2:web:3"},apiBaseUrl:"https://asia-south1-demo.cloudfunctions.net/portalApi"}),true);
});
test("Firebase adapter rejects insecure API URL",()=>{
  assert.equal(isPortalConfigured({firebase:{apiKey:"k",authDomain:"d",projectId:"d",appId:"a"},apiBaseUrl:"http://localhost"}),false);
});
