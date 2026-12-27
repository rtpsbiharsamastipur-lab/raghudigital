# Service API integration — safe implementation roadmap

Status: API foundation added on the feature branch; no real provider has been connected and no API credentials have been added.

## What is now in the repository

- `safety-reference/src/provider-client.mjs`: generic HTTPS-only server-side HTTP adapter with same-origin path enforcement, bearer-key handling, request timeout, JSON response validation, and idempotency-key requirement for POST.
- Automated tests for its security boundaries.
- The adapter is a foundation, not a provider integration. It must stay out of browser bundles.

## Provider onboarding checklist

For each service (PAN, bill payment, ticketing, document services, etc.), record:
1. Provider legal name and official developer/API documentation URL.
2. Written authorization / merchant or agent eligibility for this portal.
3. Exact API product, sandbox endpoint, request and response schemas.
4. Authentication method, rate limits, pricing, settlement and refund rules.
5. Required customer consent, data retention, and permitted document fields.
6. Sandbox test credentials stored only in server environment secrets.
7. Provider-specific adapter and schema validation tests.
8. Admin audit trail and reconciliation procedure.

Do not call unofficial/private endpoints, scrape authenticated portals, automate CAPTCHA/OTP, or claim a government application succeeded unless the authorized provider confirms success.

## Recommended low-cost rollout

- Start with one provider that already authorizes the shop's business category and offers a sandbox.
- Prefer pay-per-transaction pricing and no fixed monthly commitment while retailer volume is being established.
- Keep services without approved APIs as clearly labeled manual workflows.
- Keep API secrets on trusted server infrastructure (for example, server environment secrets); never put them in `index.html`, localStorage, GitHub commits, or retailer devices.
- Require admin approval for financial exceptions. AI can assist with form guidance and support but cannot approve wallet credits or bypass identity/consent controls.

## Activation blockers

A real provider cannot be selected or activated from repository code alone. The provider's official documentation, business authorization, sandbox access, pricing, and approved credentials are required. Never send passwords, OTPs, private keys, or service-account files in chat.

## Safe next integration stage

After selecting an authorized provider, implement its exact request/response schema in a dedicated adapter, test against sandbox-only synthetic data, and add server-side authentication/authorization plus audit logging. Production enablement remains a separate approval.
