# Official API provider research and onboarding decision

Research checked: 27 December 2026. This is a shortlist and compliance gate, not proof that this portal has an active commercial contract or API credentials.

## PAN services — distinguish verification from applications

### Official government route: Income Tax Department external-agency PAN verification webservice
- The Income Tax Department's External Agency page says an external agency can request access to the PAN Verification Webservice and, after ITD approval, verify PAN, name, date of birth, and gender.
- This is a PAN verification service. It is not a general PAN application/correction submission API.
- Registration/approval and the official technical specification are required before implementation.
- Official page: https://www.incometax.gov.in/iec/foportal/central-state-government-approved-undertaking-agency

### API Setu directory
- API Setu lists an Income Tax Department PAN tracking API supplied by UMANG and provides a sandbox entry point in its catalogue.
- Access still depends on the API provider's approval and its stated consumer/use-case terms.
- Directory: https://directory.apisetu.gov.in/api-collection/pan
- API Setu onboarding SOP: https://cdn.apisetu.gov.in/portal/assets/SOP-APISETU.pdf

### Commercial PAN verification candidate: Setu
- Setu publishes a PAN verification API quickstart and documents separate sandbox and production hosts.
- Credentials/product instance must be issued by Setu; its documentation describes customer-consented verification.
- This is verification, not a substitute for an authorized PAN application/correction channel.
- Docs: https://docs.setu.co/data/pan/quickstart

Decision: do not hard-code a PAN vendor until the shop's intended use (PAN application, correction, download, or verification) and the provider's authorized product are confirmed. Build separate service adapters for each permitted function.

## Rail ticketing — use the existing authorized agent chain

- IRCTC's policy defines the PSP as the organization appointed by IRCTC and the RSP as an agent registered under a PSP. The B2B web-services API is provided to PSPs, not to an arbitrary retailer portal.
- IRCTC publishes an authorized PSP list. It includes CSC e-Governance Services India Ltd. in the e-Governance scheme and named B2B PSPs such as Spice Money, Payworld, TBO, VIA, and others.
- For this portal, the low-risk route is to obtain written API/white-label permission from the user's existing IRCTC PSP or the appropriate authorized PSP, then integrate only the credentials and RSP permissions they issue.
- Do not scrape IRCTC websites, automate OTP/CAPTCHA, or reuse an individual agent's web login as an API.
- Official policy: https://contents.irctc.co.in/en/Policy_for_e-ticketing_Service_Providers-2013.pdf
- Official authorized PSP list: https://contents.irctc.co.in/en/IRCTC%20Authorised%20Principal%20Service%20Providers.pdf

Important scale/cost note: IRCTC's published B2B PSP norms include substantial company-level eligibility and financial requirements. This is not a realistic direct PSP route for a small retailer portal; working through an already authorized PSP is the appropriate first route.

## Integration gate for every provider

Before writing a provider-specific adapter, obtain:
1. Provider legal name and official product name.
2. Written confirmation that this business and its retailer network may use the product.
3. Current API documentation and sandbox base URL.
4. Sandbox client ID/secret issued directly by provider (never send secrets in chat or commit them).
5. Request/response schema, status lifecycle, error codes, rate limits, webhook signature rules.
6. Pricing, commission, refund/reversal, settlement, and wallet funding rules.
7. Customer consent and data retention requirements.
8. Successful synthetic sandbox test and reconciliation sign-off.

## Implementation status

- Generic server-side HTTPS adapter and tests exist in `safety-reference/src/provider-client.mjs`.
- No vendor credentials, production endpoints, or customer data have been added.
- No live service submission is enabled.
- Real provider adapters must be written only against the selected provider's approved docs and sandbox.