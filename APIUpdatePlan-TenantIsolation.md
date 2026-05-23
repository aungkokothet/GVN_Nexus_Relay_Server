# API Update Plan: Tenant Isolation by Merchant API Key

Date: 2026-04-17

Purpose: define the first security fix wedge only.

## Status Summary

API status only: 100% complete for this wedge.

### 100% Done

- Merchant API key resolution is header-only through `x-merchant-api-key`.
- Merchant cluster guard exists and compares merchant API key merchant vs merchant employee session merchant.
- Merchant UI runtime API routes are wired to the merchant cluster guard.
- Merchant integration endpoints remain merchant API key bound.
- Mobile auth still requires merchant resolution from `x-merchant-api-key` plus mobile session.
- Mobile runtime tenant-auth failures are normalized to one consistent merchant-cluster error contract.
- Swagger/OpenAPI documents the merchant runtime header requirement.
- Backend TypeScript build passes for the current implementation.

### Not Done Yet

- None for the API wedge defined in this plan.

### Remaining API Item

1. Completed: normalized mobile runtime tenant-auth failures so missing key, wrong key, and tenant mismatch now return the intended consistent merchant-cluster auth message across:
  - `/api/v1/mobile/products`
  - `/api/v1/mobile/products/:productId`
  - `/api/v1/mobile/orders`
  - `/api/v1/mobile/orders/:orderId`
  - `/api/v1/wallet/credentials`

This plan is intentionally narrow. We are not solving every security issue yet. We are fixing the tenant-boundary rule first:

- Every merchant-scoped API used by Merchant UI must be bound to the correct merchant API key.
- Every merchant-scoped API used by the customer mobile app must be bound to the correct merchant API key.
- Merchant A must not be able to access or mutate Merchant B data, even if someone has a valid session from another context.

## Goal

Make the merchant API key the cluster-binding control for:

- Merchant UI runtime APIs
- Merchant integration APIs
- Customer mobile APIs

This means a request is only valid if:

1. the request carries the correct merchant API key for that merchant cluster
2. any employee session or mobile user session also belongs to that same merchant

## Current Problem

Today the backend uses three different auth shapes:

- Internal admin APIs: admin password
- Merchant UI runtime APIs: merchant employee session token only
- Mobile APIs: merchant API key plus mobile session

The current weakness is:

- Merchant UI runtime routes are tenant-scoped by employee session merchant id, but they do not also require the merchant API key.
- That makes Merchant UI behavior inconsistent with the mobile app and weaker as a cluster-boundary contract.
- Merchant UI can still work even if the configured merchant API key is stale or wrong, which hides tenant-binding problems.

## Target Rule

For all non-admin merchant clusters:

- `x-merchant-api-key` is required.
- Merchant employee session token is required for Merchant UI runtime APIs.
- Mobile user session token is required for mobile runtime APIs.
- The merchant resolved from `x-merchant-api-key` must match the merchant resolved from the session token.
- If they do not match, return `401` or `403` and do not leak which merchant was expected.

## In Scope

### Merchant UI runtime endpoints

These must require both:

- `x-merchant-api-key`
- `Authorization: Bearer <merchantEmployeeSession>`

Endpoints:

- `/api/v1/merchant/auth/me`
- `/api/v1/merchant/auth/change-password`
- `/api/v1/merchant/balance`
- `/api/v1/merchant/products`
- `/api/v1/merchant/products/:productId`
- `/api/v1/merchant/orders`
- `/api/v1/merchant/orders/:orderId`
- `/api/v1/merchant/orders/:orderId/status`
- `/api/v1/merchant/customers`
- `/api/v1/merchant/customers/:customerId`
- `/api/v1/merchant/customers/:customerId/reset-mobile-password`
- `/api/v1/merchant/customers/export`
- `/api/v1/merchant/customers/credentials/import`

### Merchant integration endpoints

These already use merchant API key and should remain merchant-key bound:

- `/api/v1/customers/register`
- `/api/v1/employees/register`

### Mobile endpoints

These must continue requiring the correct merchant API key:

- `/api/v1/SignUp`
- `/api/v1/signin`
- `/api/v1/mobile/products`
- `/api/v1/mobile/products/:productId`
- `/api/v1/mobile/orders`
- `/api/v1/mobile/orders/:orderId`
- `/api/v1/wallet/credentials`

## Out of Scope For This Wedge

- Full RBAC by employee role
- Admin identity redesign
- Rate limiting
- Secret-redaction redesign
- Swagger cleanup beyond reflecting the new auth requirement
- Merchant UI page restructuring

Those can be handled later.

## Design Decision

Use one shared validator for merchant-cluster matching.

### New auth behavior for Merchant UI runtime routes

Current:

- Merchant employee token alone authenticates the route

New:

- Resolve merchant from `x-merchant-api-key`
- Resolve merchant + employee from merchant employee session token
- Compare merchant ids
- Only allow the request if both resolve and match

### New auth behavior for Mobile runtime routes

Keep the current dual-check idea, but make it explicit and uniform:

- Resolve merchant from `x-merchant-api-key`
- Resolve mobile user from bearer token
- Resolve merchant customer / orders / products only inside that merchant

### Header rule

Use only:

- `x-merchant-api-key`

Do not allow merchant API key fallback through:

- `Authorization: Bearer <merchantApiKey>`

Reason:

- `Authorization` should be reserved for signed sessions
- `x-merchant-api-key` should be reserved for cluster binding
- This removes ambiguity and accidental misuse

## Backend Changes

### 1. Tighten merchant API key resolver

File:

- `src/interfaces/http/rest/public/merchant-auth.ts`

Change:

- stop accepting merchant API key from `Authorization: Bearer ...`
- accept only `x-merchant-api-key`

Expected result:

- clearer separation between API key auth and session auth

### 2. Add a merchant cluster match guard for Merchant UI routes

Suggested file:

- `src/interfaces/http/rest/public/merchant-cluster-auth.ts`

Suggested behavior:

- authenticate merchant from API key
- authenticate merchant employee from session
- require both merchant ids to match
- return a normalized auth result:
  - merchant
  - employee
  - session

### 3. Move Merchant UI runtime routes to the new dual guard

Files:

- `src/interfaces/http/rest/public/merchant/runtime-auth-route.ts`
- `src/interfaces/http/rest/public/merchant/balance-route.ts`
- `src/interfaces/http/rest/public/merchant/product-route.ts`
- `src/interfaces/http/rest/public/merchant/order-route.ts`
- `src/interfaces/http/rest/public/merchant/customer-runtime-route.ts`

Change:

- replace direct `authenticateMerchantEmployee(request)` usage with the new cluster-bound auth helper

### 4. Keep mobile auth strict and explicit

Files:

- `src/interfaces/http/rest/public/mobile-user-auth.ts`
- `src/interfaces/http/rest/public/mobile/auth-route.ts`

Change:

- verify mobile flows continue to require merchant API key from header only
- make mismatch errors consistent

### 5. Swagger/OpenAPI update

File:

- `src/server.ts`

Change:

- Merchant UI runtime routes must document both:
  - `x-merchant-api-key`
  - merchant employee bearer session

Expected result:

- merchant dev teams know they need both headers

## Merchant UI Changes

The Merchant UI must send the merchant API key on all merchant runtime requests, not just admin/mobile-test utilities.

Areas to update:

- auth/session bootstrap calls after login
- products pages
- orders pages
- customers pages
- balance page

Expected request shape:

- `Authorization: Bearer <employeeSessionToken>`
- `x-merchant-api-key: <merchantClusterApiKey>`

Important:

- The UI must not silently use some other merchant's live key fetched from admin data.
- For tenant runtime pages, the source of truth should be the configured merchant cluster key for that deployment.

## Mobile App Changes

The mobile app is already conceptually aligned. We only need to preserve the rule:

- every request sends the merchant API key from app config
- bearer token remains mobile user session only

No cross-merchant fallback logic should exist.

## Error Contract

For wrong or missing key:

- `401 UNAUTHORIZED`
- message: `Valid merchant API key required in x-merchant-api-key`

For session valid but key belongs to different merchant:

- `403 FORBIDDEN` or `401 UNAUTHORIZED`

Recommended:

- use `401` for all cluster-auth failures to avoid giving attackers extra tenant-matching information

## Verification Plan

### Backend verification

1. Merchant employee token + correct merchant API key for same merchant:
- should succeed

2. Merchant employee token + missing merchant API key:
- should fail

3. Merchant employee token + wrong merchant API key from another merchant:
- should fail

4. Mobile user token + correct merchant API key:
- should succeed

5. Mobile user token + wrong merchant API key:
- should fail

6. Merchant integration endpoint with correct API key:
- should succeed

7. Merchant integration endpoint with wrong API key:
- should fail

### UI verification

1. Merchant UI with stale/wrong key in env:
- runtime APIs must fail clearly

2. Merchant UI with correct key:
- products/orders/customers/balance must work

3. Mobile app with wrong key:
- signin/signup/runtime must fail

4. Mobile app with correct key:
- must work as before

## Risks

### Risk 1. Merchant UI breaks immediately after enforcement

Reason:

- current Merchant UI runtime pages mostly rely on employee session only

Mitigation:

- update Merchant UI header injection in the same delivery window as backend enforcement

### Risk 2. Existing tools use bearer fallback for merchant API key

Reason:

- current backend accepts `Authorization: Bearer <merchantApiKey>`

Mitigation:

- remove fallback deliberately and update any internal callers

### Risk 3. Admin page may mask the real source of the key

Reason:

- some flows currently prefer a live merchant object key over env fallback

Mitigation:

- do not use admin-derived merchant keys for merchant runtime tenant binding

## Recommended Delivery Order

1. Backend: remove bearer fallback for merchant API key
2. Backend: add merchant cluster dual-auth guard for merchant runtime routes
3. Backend: update swagger
4. Merchant UI: send `x-merchant-api-key` on every merchant runtime request
5. Merchant UI: remove any hidden fallback that masks wrong cluster key
6. Mobile app: verify no regressions
7. End-to-end tenant isolation tests

## Definition of Done

This wedge is complete when:

- Merchant UI runtime APIs fail without the correct merchant API key
- Merchant UI runtime APIs fail with another merchant's API key
- Mobile APIs fail with another merchant's API key
- Merchant A cannot read or mutate Merchant B data through merchant runtime or mobile runtime routes
- Swagger reflects the required headers correctly
