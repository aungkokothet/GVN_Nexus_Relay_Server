# API Security Review

Date: 2026-04-17

Scope: backend API security review for the current route surface in `src/interfaces/http/rest/**` and the custom Swagger surface in `src/server.ts`.

Audience model used in this review:

- Internal team: platform/control-plane operators only
- Merchant dev team: each merchant's own backend/frontend developers
- Mobile app team: branded customer mobile app developers for one merchant

This review is focused on tenant isolation, auth boundaries, secret exposure, and endpoint fit-for-purpose. It is not a penetration test and it is not a code-style review.

## Executive Summary

The current backend has a workable route split, but the trust boundaries are too loose in several places.

The biggest problems are:

1. Critical: customer mobile wallet credentials endpoint returns wallet secrets, recovery phrase material, and the merchant's upstream NowNodes API key.
2. Critical: internal admin APIs return merchant API keys and full merchant config payloads, including sensitive control-plane material, behind one shared admin password.
3. High: there is no effective role-based authorization once a merchant employee is authenticated. Any active employee token can perform high-impact merchant actions.
4. High: session signing secrets fall back to `ADMIN_PASSWORD` and then to hardcoded dev strings if dedicated secrets are not configured.
5. High: merchant API key auth accepts both `x-merchant-api-key` and `Authorization: Bearer <apiKey>`, which broadens the attack surface and makes auth behavior harder to reason about.
6. High: there is no visible rate limiting or brute-force protection on login or high-value endpoints.

Net assessment:

- Internal API is over-privileged and too easy to misuse if credentials leak.
- Merchant runtime API has decent tenant scoping by `merchantId`, but lacks RBAC.
- Mobile API correctly rejects wrong merchant API keys, but the wallet credentials contract is far too sensitive for a customer app.
- Merchant integration API is powerful enough that leaked merchant API keys can create or mutate merchant-scoped records.

## Auth Zones

### 1. Internal Admin API

Auth mechanism:

- Shared `ADMIN_PASSWORD`
- Accepted as `Authorization: Bearer <ADMIN_PASSWORD>`
- Also accepted as Basic Auth `admin:<ADMIN_PASSWORD>`
- Internal docs set a cookie equal to the raw admin password

Primary files:

- `src/interfaces/http/rest/internal/admin-auth.ts`
- `src/interfaces/http/rest/internal/merchant/onboard-route.ts`

Assessment:

- This is a single shared super-admin secret, not a real admin identity model.
- There is no per-admin user, no role separation, no step-up auth, and no audit identity.
- Once leaked, it grants full control-plane access across all merchants.

### 2. Merchant Employee Runtime API

Auth mechanism:

- Merchant employee session token in `Authorization: Bearer <token>`
- Token contains `merchantId`, `employeeId`, role, status, expiry

Primary files:

- `src/interfaces/http/rest/public/merchant-employee-auth.ts`
- `src/interfaces/http/rest/public/merchant-employee-session.ts`
- `src/interfaces/http/rest/public/merchant/*.ts`

Assessment:

- Tenant scoping is mostly correct because route handlers fetch data by authenticated `merchant.id`.
- Role claims exist in the token, but route handlers do not enforce role-based permissions.

### 3. Merchant API Key Integration API

Auth mechanism:

- Primary: `x-merchant-api-key`
- Also accepted: `Authorization: Bearer <merchantApiKey>`

Primary files:

- `src/interfaces/http/rest/public/merchant-auth.ts`
- `src/interfaces/http/rest/public/merchant/registration-route.ts`
- `src/interfaces/http/rest/public/mobile/auth-route.ts`

Assessment:

- This is the merchant-to-platform integration boundary.
- The fallback to bearer-token style auth increases confusion and makes accidental key reuse easier.

### 4. Mobile Customer API

Auth mechanism:

- Merchant API key plus mobile user session token for most mobile runtime routes
- Mobile signup/signin require merchant API key

Primary files:

- `src/interfaces/http/rest/public/mobile/auth-route.ts`
- `src/interfaces/http/rest/public/mobile-user-auth.ts`
- `src/interfaces/http/rest/public/mobile/*.ts`

Assessment:

- The dual check is directionally correct.
- The wallet credentials payload is not safe for an end-customer mobile contract.

## Endpoint Inventory

## Internal Admin Endpoints

All endpoints below use full admin authority.

| Endpoint | Method | Intended audience | Current auth | Security review |
| --- | --- | --- | --- | --- |
| `/internal/merchant` | GET | Internal only | Admin password | Too much data returned. Includes `apiKey` and full `config`. |
| `/internal/merchant/:merchantId` | GET | Internal only | Admin password | Returns merchant API key. Sensitive. |
| `/internal/merchant/:merchantId` | PATCH | Internal only | Admin password | High impact. No admin identity/audit actor. |
| `/internal/merchant/:merchantId/regenerate-api-key` | POST | Internal only | Admin password | Very high impact. No rotation confirmation, no audit identity, no dual control. |
| `/internal/merchant/:merchantId/employees` | GET | Internal only | Admin password | Appropriate audience, but still behind one shared secret. |
| `/internal/merchant/:merchantId/employees` | POST | Internal only | Admin password | Can create merchant staff with credentials. High impact. |
| `/internal/merchant/:merchantId/employees/:employeeId` | GET | Internal only | Admin password | Internal only. Acceptable audience, weak admin auth model. |
| `/internal/merchant/:merchantId/employees/:employeeId` | PATCH | Internal only | Admin password | High impact. |
| `/internal/merchant/:merchantId/employees/:employeeId/suspend` | POST | Internal only | Admin password | High impact. |
| `/internal/merchant/:merchantId/employees/:employeeId/activate` | POST | Internal only | Admin password | High impact. |
| `/internal/merchant/:merchantId/employees/:employeeId` | DELETE | Internal only | Admin password | High impact. |
| `/internal/merchant/:merchantId/employees/:employeeId/reset-password` | POST | Internal only | Admin password | High impact. |
| `/internal/merchant/onboard-config` | POST | Internal only | Admin password | Extremely sensitive. Accepts merchant onboarding config including encrypted seed material and upstream service keys. |

## Merchant Employee Runtime Endpoints

All endpoints below are scoped to the authenticated merchant, which is good. The main weakness is missing RBAC.

| Endpoint | Method | Intended audience | Current auth | Security review |
| --- | --- | --- | --- | --- |
| `/api/v1/merchant/auth/login` | POST | Merchant UI | Merchant code + employee credentials | No visible rate limiting. |
| `/api/v1/merchant/auth/me` | GET | Merchant UI | Employee session token | Fine. |
| `/api/v1/merchant/auth/change-password` | POST | Merchant UI | Employee session token | Fine, but no rate limiting on login still matters. |
| `/api/v1/merchant/balance` | GET | Merchant UI | Employee session token | Good tenant scoping. |
| `/api/v1/merchant/products` | GET/POST | Merchant UI | Employee session token | No role checks. Any active employee can manage products. |
| `/api/v1/merchant/products/:productId` | GET/PUT/DELETE | Merchant UI | Employee session token | No role checks. |
| `/api/v1/merchant/orders` | GET | Merchant UI | Employee session token | Good tenant scoping. |
| `/api/v1/merchant/orders/:orderId` | GET | Merchant UI | Employee session token | Good tenant scoping. |
| `/api/v1/merchant/orders/:orderId/status` | PUT | Merchant UI | Employee session token | No role checks. Any active employee can mark orders delivered/cancelled. |
| `/api/v1/merchant/customers` | GET/POST | Merchant UI | Employee session token | No role checks. |
| `/api/v1/merchant/customers/:customerId` | PATCH/DELETE | Merchant UI | Employee session token | No role checks. |
| `/api/v1/merchant/customers/:customerId/reset-mobile-password` | POST | Merchant UI | Employee session token | Very sensitive. Any active employee can reset customer mobile passwords. |
| `/api/v1/merchant/customers/export` | POST | Merchant UI | Employee session token | Sensitive customer export. No role checks. |
| `/api/v1/merchant/customers/credentials/import` | POST | Merchant UI | Employee session token | Very sensitive. Imports wallet secrets into system storage. No role checks. |

## Merchant API Key Integration Endpoints

These are the routes a merchant's dev team could use directly with the merchant API key.

| Endpoint | Method | Intended audience | Current auth | Security review |
| --- | --- | --- | --- | --- |
| `/api/v1/customers/register` | POST | Merchant dev team | Merchant API key | Acceptable integration endpoint. |
| `/api/v1/employees/register` | POST | Merchant dev team | Merchant API key | Too open. Caller can assign roles up to `OWNER`, even though no login credentials are created here. Still a tenant-governance risk. |

## Mobile App Endpoints

| Endpoint | Method | Intended audience | Current auth | Security review |
| --- | --- | --- | --- | --- |
| `/api/v1/SignUp` | POST | Mobile app | Merchant API key | Works as merchant binding, but no rate limiting. |
| `/api/v1/signin` | POST | Mobile app | Merchant API key | Works as merchant binding, but no rate limiting. |
| `/api/v1/mobile/products` | GET | Mobile app | Merchant API key + mobile session | Good tenant scoping. |
| `/api/v1/mobile/products/:productId` | GET | Mobile app | Merchant API key + mobile session | Good tenant scoping. |
| `/api/v1/mobile/orders` | POST | Mobile app | Merchant API key + mobile session | Good merchant scoping through merchant customer lookup. |
| `/api/v1/mobile/orders` | GET | Mobile app | Merchant API key + mobile session | Good merchant/customer scoping. |
| `/api/v1/mobile/orders/:orderId` | GET | Mobile app | Merchant API key + mobile session | Good merchant/customer scoping. |
| `/api/v1/wallet/credentials` | GET | Mobile app | Merchant API key + mobile session | Critical overexposure. Returns wallet secret, recovery phrase, derivation path, and merchant NowNodes API key. |

## Findings

### Critical 1. `/api/v1/wallet/credentials` exposes customer custody secrets and merchant upstream API secrets

File:

- `src/interfaces/http/rest/public/mobile/wallet-route.ts`

Current behavior:

- Returns `secret`
- Returns `recoveryPhrase`
- Returns `derivationPath`
- Returns merchant `nownodeApiKey`

Why this is critical:

- A mobile app user or anyone who compromises the app session can extract full wallet custody material.
- The route also leaks the merchant's NowNodes API key, which is infrastructure-level secret material.
- This makes the mobile app a secret-distribution channel instead of a consumer app.

Recommended direction:

- Remove `secret`, `recoveryPhrase`, and `nownodeApiKey` from the mobile runtime response.
- If wallet export or recovery is needed, move it behind a separate explicit recovery flow with stronger verification.
- Proxy balance and transfer operations server-side or use dedicated short-lived scoped credentials, not the merchant's raw upstream API key.

### Critical 2. Internal merchant list/detail endpoints expose merchant API keys and raw config

Files:

- `src/application/merchant/list-merchants.ts`
- `src/application/merchant/get-merchant-detail.ts`

Current behavior:

- `/internal/merchant` returns merchant `apiKey`
- `/internal/merchant` returns parsed `config`
- Merchant config includes onboarding material such as encrypted seeds and NowNodes key

Why this is critical:

- The internal list endpoint is effectively a secret dump for all merchants.
- One leaked admin password gives access to every merchant API key and configuration.

Recommended direction:

- Stop returning raw `apiKey` by default from list/detail endpoints.
- Return only masked keys unless an explicit rotate/reveal flow is used.
- Redact config secrets in list responses.
- Move sensitive reveal actions into a narrower admin-only workflow with audit logging.

### Critical 3. Admin auth is one shared secret with full platform authority

File:

- `src/interfaces/http/rest/internal/admin-auth.ts`

Current behavior:

- Admin access is a shared password accepted as bearer token or Basic Auth
- Internal docs store a cookie with the raw admin password value

Why this is critical:

- There is no admin identity, only possession of a shared secret.
- There is no meaningful attribution for who created an employee, rotated a key, or changed a merchant.

Recommended direction:

- Replace shared-password admin auth with named admin users and signed sessions.
- Add audit trail fields on sensitive actions.
- Remove cookie storage of the raw admin password.

### High 4. Merchant employee RBAC is missing

Files:

- `src/interfaces/http/rest/public/merchant-employee-auth.ts`
- `src/interfaces/http/rest/public/merchant/*.ts`

Current behavior:

- Tokens carry `role`
- Route handlers do not enforce role-based permissions

Impact:

- Any active employee can manage products, customer records, customer exports, credential imports, order status updates, and mobile password resets.

Recommended direction:

- Add route-level permission guards.
- Suggested minimum split:
  - `OWNER` / `ADMIN`: customer export/import, password resets, staff management
  - `MANAGER`: order + product management
  - `CASHIER` / `STAFF`: read-only or limited operational actions only

### High 5. Session signing secrets have unsafe fallbacks

Files:

- `src/interfaces/http/rest/public/merchant-employee-session.ts`
- `src/interfaces/http/rest/public/mobile-user-session.ts`

Current behavior:

- Merchant session secret falls back to `MERCHANT_SESSION_SECRET`, then `ADMIN_PASSWORD`, then `"merchant-runtime-dev-secret"`
- Mobile session secret falls back to `MOBILE_SESSION_SECRET`, then `ADMIN_PASSWORD`, then `"mobile-runtime-dev-secret"`

Impact:

- If dedicated secrets are missing, session integrity depends on the shared admin password.
- In the worst case, deployments can silently run on hardcoded dev secrets.

Recommended direction:

- Fail startup if dedicated session secrets are not configured in non-local environments.
- Never fall back to `ADMIN_PASSWORD` or hardcoded defaults in production.

### High 6. Merchant API key auth accepts bearer-token fallback

File:

- `src/interfaces/http/rest/public/merchant-auth.ts`

Current behavior:

- Merchant API key can come from `x-merchant-api-key`
- Or from `Authorization: Bearer <apiKey>`

Impact:

- Broadens the accepted auth surface
- Makes tooling and UI behavior harder to reason about
- Increases the chance of cross-use between employee sessions and merchant API keys

Recommended direction:

- Require merchant API keys only in `x-merchant-api-key`
- Reserve `Authorization: Bearer` exclusively for signed user or employee sessions

### High 7. No visible brute-force protection or rate limiting

Files reviewed:

- `src/interfaces/http/rest/public/mobile/auth-route.ts`
- `src/interfaces/http/rest/public/merchant/runtime-auth-route.ts`
- `package.json`

Observation:

- No visible rate limiting middleware or per-route throttling is configured in the current backend route stack.

Impact:

- Merchant and mobile login endpoints are brute-forceable.
- Admin endpoints also lack apparent request throttling.

Recommended direction:

- Add IP and identity-based rate limits for:
  - `/api/v1/merchant/auth/login`
  - `/api/v1/signin`
  - `/api/v1/SignUp`
  - internal admin endpoints

### Medium 8. Merchant API key integration can create merchant employees with high roles

Files:

- `src/interfaces/http/rest/public/merchant/registration-route.ts`
- `src/application/merchant/register-employee.ts`

Current behavior:

- `/api/v1/employees/register` accepts roles including `OWNER`, `ADMIN`, `MANAGER`

Impact:

- Even if this flow does not create login credentials, it lets external integrations assert privileged employee roles in merchant-scoped records.

Recommended direction:

- Restrict this route to low-privilege sync roles only, or remove role assignment from the public integration route entirely.

### Medium 9. Internal docs access path is convenient but too permissive for a high-risk surface

Files:

- `src/interfaces/http/rest/internal/admin-auth.ts`
- `src/server.ts`

Current behavior:

- `/docs/internal` can be accessed with the same shared admin password used for write-capable admin APIs

Impact:

- Anyone with the admin password can discover and execute all high-impact control-plane actions through Swagger.

Recommended direction:

- Separate read-only docs access from write-capable admin execution, or restrict internal Swagger outside production.

## What Is Working Well

- Merchant runtime routes generally scope reads and writes by authenticated `merchant.id`.
- Mobile product and order routes do check both merchant and mobile user context.
- Password hashing uses `scrypt`, which is directionally reasonable.
- Order and product fetches are scoped to tenant-specific repository methods.

## Recommended Remediation Plan

### Phase 1: Immediate

- Remove secret material from `/api/v1/wallet/credentials`
- Remove `nownodeApiKey` from all mobile responses
- Stop returning raw merchant `apiKey` and full `config` from internal list/detail endpoints
- Rotate `ADMIN_PASSWORD`
- Set dedicated `MERCHANT_SESSION_SECRET` and `MOBILE_SESSION_SECRET`
- Remove hardcoded secret fallbacks in non-local environments

### Phase 2: Short term

- Add RBAC to merchant employee routes
- Add rate limiting to merchant login, mobile login, signup, and admin routes
- Remove bearer-token fallback for merchant API key auth
- Restrict `/api/v1/employees/register` role handling

### Phase 3: Structural

- Replace shared admin password with named internal admin identities
- Add audit logging for:
  - merchant API key rotation
  - merchant employee creation/update/reset
  - customer export/import
  - password resets
- Split internal admin tooling from merchant-facing UI surfaces

## Final Assessment

Current backend security posture is not ready for broad delegated usage by multiple merchant dev teams without tightening the boundary model.

The core issue is not that tenant scoping is completely broken. The core issue is that:

- internal control-plane access is too easy to abuse once leaked
- merchant employee permissions are too broad once authenticated
- mobile runtime is currently trusted with secrets it should never receive

Those three items should be treated as the priority security wedge before expanding API usage further.
