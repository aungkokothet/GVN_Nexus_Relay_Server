# Implementation Status And Alignment Tasks

> Status legend: `[x]` done, `[-]` partially done / needs alignment, `[ ]` not done

This file is the current execution tracker based on:

- implemented code in `src/`
- current Prisma schema
- `corrections.md`
- Merchant SaaS spec inputs added on March 29, 2026
- extracted endpoint updates from `API updates overview (1).xlsx`
- PDF section headings from `Merchant SaaS API v1 29Mar26.pdf`
- `merchantRuntimeAPIspec.md`

This is not just a build log.
It distinguishes between:

- what is already implemented
- what the new specs say the system should become
- what must be corrected or realigned

## 1. Source Of Truth And Alignment Rules

- [x] `corrections.md` reviewed
- [x] New Merchant SaaS spec files reviewed as far as the current environment allowed
- [x] Tasks are now aligned to the updated authority order

Current authority order from `corrections.md`:

1. Wallet API Contract
2. Wallet Domain Rules
3. Architecture / infra flow
4. `tasks.md`
5. Requirements / business context

Implementation consequence:

- [x] `tasks.md` must no longer be treated as an independent roadmap
- [x] `tasks.md` must reflect the API contracts and corrected architecture
- [ ] Future code changes must be checked against spec first, not inferred from current implementation

## 2. What Is Already Implemented In Code

### Platform And Delivery Foundation

- [x] Fastify server scaffolded
- [x] Shared error handler implemented
- [x] Shared response envelope implemented
- [x] Health endpoint implemented
- [x] Swagger UI infrastructure implemented
- [x] Swagger separated into:
  - `/docs/internal`
  - `/docs/api`

### Internal Admin / Onboarding Surface

- [x] Admin bearer auth implemented using `ADMIN_PASSWORD`
- [x] `POST /internal/merchant/onboard-config` implemented
- [x] `GET /internal/merchant` implemented
- [x] Merchant onboarding stores:
  - `merchantId`
  - `apiKey`
  - merchant config JSON
  - network
  - asset code
- [x] Merchant onboarding is idempotent by `assetCode`

### Merchant Tenant Runtime Identity

- [x] Merchant API-key auth implemented
- [x] Merchant customer registration / resolution implemented:
  - `POST /api/v1/customers/register`
- [x] Merchant employee registration / resolution implemented:
  - `POST /api/v1/employees/register`
- [x] Merchant customer identity model implemented in Prisma
- [x] Merchant employee identity model implemented in Prisma
- [x] Tenant-safe customer identity derivation implemented
- [x] Separate employee identity derivation implemented

### Wallet Foundation

- [x] Wallet schema exists
- [x] Sensitive data schema exists
- [x] Wallet core primitives exist
- [x] Wallet lookup by internal user id is used from merchant customer registration

## 3. What The New Specs Say The System Should Be

Based on `corrections.md`, spreadsheet updates, and the PDF section titles, the target direction is broader and more specific than the current code.

### Merchant SaaS Surface Expected By New Spec

The new spec indicates the Merchant SaaS API should include or prioritize:

- [ ] Merchant UI auth under `/api/v1/merchant/*`
- [ ] `GET /wallet/credentials`
- [ ] `GET /api/v1/merchant/customers`
- [ ] `POST /api/v1/merchant/customers`
- [ ] `POST /api/v1/merchant/customers/import`
- [ ] `GET /api/v1/merchant/balance`
- [ ] `GET /api/v1/merchant/settings`
- [ ] `POST /api/v1/merchant/customers/export`
- [ ] `POST /api/v1/merchant/customers/credentials/import`
- [ ] `POST /api/v1/merchant/cards/export`

### Internal Admin Control Plane Expected By Current Security Direction

Based on `internalAPIspecs.md`, the internal API should also own secure provisioning for merchants and merchant employees.

Required internal additions:

- [ ] `GET /internal/merchant/:merchantId`
- [ ] `PATCH /internal/merchant/:merchantId`
- [ ] `POST /internal/merchant/:merchantId/regenerate-api-key`
- [ ] `GET /internal/merchant/:merchantId/employees`
- [ ] `POST /internal/merchant/:merchantId/employees`
- [ ] `GET /internal/merchant/:merchantId/employees/:employeeId`
- [ ] `PATCH /internal/merchant/:merchantId/employees/:employeeId`
- [ ] `POST /internal/merchant/:merchantId/employees/:employeeId/suspend`
- [ ] `POST /internal/merchant/:merchantId/employees/:employeeId/activate`
- [ ] `DELETE /internal/merchant/:merchantId/employees/:employeeId`
- [ ] `POST /internal/merchant/:merchantId/employees/:employeeId/reset-password`

### Mobile / Compatibility Direction From Spreadsheet

The spreadsheet suggests the SaaS/API direction also includes:

- [ ] keep simplified sign-up flow
- [ ] keep simplified sign-in flow
- [ ] add `POST /mobile/auth` bootstrap JWT flow
- [ ] replace old wallet read endpoints with `GET /wallet/credentials`
- [ ] move wallet activation / wallet creation concerns away from old backend-style wallet engine behavior
- [ ] move to direct Stellar balance query model

### Wallet Architectural Direction From Corrections

The corrected architecture requires:

- [ ] Wallet must not behave as an internal ledger
- [ ] Balance must come from Stellar
- [ ] Transactions must come from Stellar
- [ ] Private keys must remain hidden and infrastructure-owned
- [ ] Controllers must stay thin
- [ ] Use case boundaries must be explicit
- [ ] Wallet lifecycle rules must be enforced exactly

## 4. Current Gaps Between Code And New Specs

These are the most important mismatches right now.

### Merchant Runtime Endpoints Mismatch

- [-] Current code exposes:
  - `POST /api/v1/customers/register`
  - `POST /api/v1/employees/register`
- [ ] Merchant UI direction now points toward a separate namespace:
  - `POST /api/v1/merchant/auth/login`
  - `GET /api/v1/merchant/auth/me`
  - `POST /api/v1/merchant/auth/change-password`
  - `GET /api/v1/merchant/customers`
  - `POST /api/v1/merchant/customers`
  - `POST /api/v1/merchant/customers/import`
  - `GET /api/v1/merchant/balance`
  - `GET /api/v1/merchant/settings`

Interpretation:

- the current registration endpoints are useful groundwork
- but they are not yet the final contract indicated by the merchant runtime spec

### Merchant Employee Flow

- [-] Employee identity is implemented
- [x] Merchant employee provisioning is now controlled by internal admin endpoints
- [x] Merchant employee credentials are now generated/reset through internal endpoints
- [ ] Merchant UI employee access is not yet protected by a dedicated `/api/v1/merchant/auth/*` flow
- [ ] We still need a final decision on whether `/api/v1/employees/register` stays as a compatibility helper or is deprecated later

### Wallet Responsibility Mismatch

- [-] Current code is moving toward wallet-linked customer identity
- [ ] New spreadsheet note suggests a stronger separation:
  - backend as credential provider
  - mobile as wallet executor
  - Dapp as wallet creator
- [ ] We need to explicitly decide whether this refactor will:
  - implement full wallet execution in backend
  - or pivot to credentials-and-metadata backend only for merchant/mobile flows

### Public Contract Maturity

- [-] `/docs/api` exists
- [ ] `/docs/api` does not yet reflect the new `/api/v1/merchant/*` runtime surface
- [ ] Current public contract is still too small compared with the target

## 5. Immediate Corrections To Apply In Planning

These are planning corrections, not necessarily same-turn code tasks.

### Contract And Architecture Discipline

- [ ] Treat Wallet API Contract as non-negotiable source of truth
- [ ] Treat Merchant SaaS API spec as source of truth for merchant-facing public routes
- [ ] Stop expanding public routes ad hoc without mapping them to spec sections first
- [ ] Ensure each endpoint maps to exactly one use case

### Reclassify Current Merchant Registration Work

- [ ] Decide whether `POST /api/v1/customers/register` becomes:
  - final endpoint
  - compatibility endpoint
  - internal implementation helper behind `POST /api/v1/merchant/customers`
- [ ] Decide whether `POST /api/v1/employees/register` remains part of the product surface or becomes deprecated once merchant runtime auth is live

## 6. What Is Supposed To Be Built Next

This section reflects the most likely next build tasks from the new specs and current code.

### Phase A: Lock The Merchant SaaS Public Contract

- [ ] Define the final merchant-facing endpoint list from the new PDF/spec
- [ ] Normalize route naming to the approved contract
- [ ] Decide versioning and path style consistency
- [ ] Update `/docs/api` to match that contract exactly

Likely high-priority endpoints from the new spec:

- [ ] `POST /api/v1/merchant/auth/login`
- [ ] `GET /api/v1/merchant/auth/me`
- [ ] `POST /api/v1/merchant/auth/change-password`
- [ ] `GET /api/v1/merchant/settings`
- [ ] `GET /api/v1/merchant/customers`
- [ ] `POST /api/v1/merchant/customers`
- [ ] `POST /api/v1/merchant/customers/import`
- [ ] `GET /api/v1/merchant/balance`
- [ ] `GET /wallet/credentials`

### Phase B: Merchant Auth And Session Flows

- [x] Implement merchant employee provisioning through internal admin endpoints
- [ ] Implement Merchant UI auth flow for human employees under `/api/v1/merchant/auth/*`, distinct from merchant API-key auth
- [ ] Implement or define `POST /mobile/auth`
- [ ] Clarify how JWT, merchant API key, and admin password coexist
- [ ] Document which routes are:
  - admin-only
  - merchant-backend-only
  - mobile-client-facing
  - merchant-employee-ui-facing

### Phase C: Wallet Credential And Balance Flows

- [ ] Implement `GET /wallet/credentials`
- [ ] Define what wallet credentials means in the corrected architecture
- [ ] Implement `GET /balance` backed by Stellar query, not DB balances
- [ ] Decide whether backend signs transactions or only exposes credentials for mobile execution in this SaaS slice

### Phase D: Customer Management Flows

- [ ] Implement `GET /api/v1/merchant/customers`
- [ ] Implement `POST /api/v1/merchant/customers`
- [ ] Implement `POST /api/v1/merchant/customers/import`
- [ ] Implement `POST /api/v1/merchant/customers/export`
- [ ] Implement `POST /api/v1/merchant/customers/credentials/import`
- [ ] Decide how these customer flows map to:
  - MerchantCustomer entity
  - wallet identity
  - mobile compatibility

### Phase E: Additional Merchant SaaS Features

- [ ] Implement `GET /api/v1/merchant/settings`
- [ ] Implement `POST /api/v1/merchant/cards/export`
- [ ] Review retained merchant UI endpoints from spreadsheet:
  - batch order
  - product management
  - order processing

### Phase F: Internal Merchant Provisioning Layer

- [x] Implement merchant detail endpoint
- [x] Implement merchant update endpoint
- [x] Implement merchant API-key rotation endpoint
- [x] Implement merchant employee list endpoint
- [x] Implement merchant employee create endpoint
- [x] Implement merchant employee detail endpoint
- [x] Implement merchant employee update endpoint
- [x] Implement merchant employee suspend endpoint
- [x] Implement merchant employee activate endpoint
- [x] Implement merchant employee delete / logical delete endpoint
- [x] Implement merchant employee password reset endpoint

## 7. Wallet Work That Is Still Required

Independent of the merchant SaaS routes, the corrected wallet architecture still requires:

- [ ] canonical wallet use cases
- [ ] `WalletRepository`
- [ ] `SecretKeyStore`
- [ ] `StellarClient`
- [ ] lifecycle enforcement:
  - `CREATED`
  - `ACTIVE`
  - `SUSPENDED`
  - `DELETED`
- [ ] contract-accurate wallet endpoints if this backend remains the wallet execution surface
- [ ] error mapping exactly as defined by wallet API contract

## 8. Testing And Validation Still Missing

- [ ] Automated domain tests
- [ ] Automated application tests
- [ ] Automated API contract tests
- [ ] Swagger separation tests
- [ ] Merchant auth failure tests
- [ ] Internal admin provisioning tests for merchant employees
- [ ] Merchant employee credential reset tests
- [ ] Merchant runtime auth tests for `/api/v1/merchant/auth/*`
- [ ] Wallet rule enforcement tests
- [ ] Contract regression tests against the new Merchant SaaS API spec

## 9. Operational / Tooling Gaps

- [-] TypeScript build passes
- [-] Manual smoke test for onboarding and current registration endpoints passed
- [ ] Prisma generate still hits Windows DLL lock issue
- [ ] No stable automated local verification workflow yet

## 10. Frontend Coordination

The repo now also contains an existing merchant UI app under `MerchantFrontEnd/`.

Frontend reality:

- [x] Merchant frontend exists
- [x] Frontend has pages for login, register, dashboard, customers, products, and orders
- [x] Frontend is currently static / mock-data driven
- [x] No real backend API integration exists yet
- [x] Dedicated frontend implementation tracker created:
  - `MerchantFrontEnd/frontendtasks.md`

Backend tasks that directly support frontend proof-of-work:

- [x] Merchant API-key auth exists
- [x] Customer registration endpoint exists
- [ ] Need merchant employee runtime auth endpoints under `/api/v1/merchant/auth/*`
- [ ] Need a frontend-facing integration path using `/api/v1/merchant/*`
- [ ] Need a stable decision on whether current customer registration endpoint is temporary or final
- [ ] Need a secure merchant employee login/provisioning story before wiring merchant UI auth screens
- [ ] Need to run frontend against backend and prove at least one real end-to-end flow

Recommended joint proof step:

- [ ] wire MerchantFrontEnd login page to `/api/v1/merchant/auth/login`
- [ ] wire MerchantFrontEnd Customers page to `/api/v1/merchant/customers`
- [ ] verify one real employee login plus customer creation flow end to end

## 11. Recommended Priority Order Now

Based on the new specs, the next work should be:

1. [ ] freeze the merchant-facing API contract from the new spec
2. [x] implement internal merchant and merchant-employee provisioning endpoints
3. [ ] implement secure merchant employee auth for merchant UI under `/api/v1/merchant/auth/*`
4. [ ] realign current merchant customer endpoints to `/api/v1/merchant/*`
5. [ ] decide the final runtime role of `/api/v1/employees/register`
6. [ ] implement `GET /wallet/credentials`
7. [ ] implement `/api/v1/merchant/balance`
8. [ ] implement merchant customer list/create/import/export flows
9. [ ] complete missing wallet architecture and tests

## 12. Practical Summary

Current reality:

- onboarding exists
- Swagger separation exists
- merchant API-key auth exists
- customer and employee identity groundwork exists
- internal merchant employee provisioning is implemented

But according to the newly added specs:

- the public Merchant SaaS contract is still incomplete
- the merchant runtime surface should be split under `/api/v1/merchant/*`
- the current public endpoints are only partial groundwork
- merchant employee access must be secured through internal provisioning plus runtime auth
- wallet behavior and merchant SaaS behavior must be clarified and realigned before large new feature work continues
