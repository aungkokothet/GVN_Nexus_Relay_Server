# Internal API Specs

## 0. Purpose

This document defines the **internal admin-only control-plane API** for:

- merchant onboarding
- merchant administration
- merchant employee provisioning
- merchant employee credential management
- merchant operational lifecycle actions

The main purpose of this internal API is to prevent merchant UI access from becoming an open signup surface.

This means:

- platform admins provision merchants
- platform admins provision merchant employees
- merchant employees authenticate later through runtime auth
- merchant API keys are used for system integration, not human login

---

## 1. Scope

Base namespace:

```txt
/internal/*
```

This internal API is:

- not part of the mobile contract
- not part of the merchant runtime `/api/v1` public surface
- not intended for direct customer/mobile use

This internal API is for:

- platform administrators
- internal operations tooling
- merchant tenant provisioning and maintenance

---

## 2. Source Of Truth For This Spec

This document should be interpreted together with:

- `corrections.md`
- `tasks.md`
- `api_spec.md`
- `OriginalBackendAPIspec.md`
- `MerchantDataModels.md`

Authority note:

- mobile/runtime compatibility rules apply mainly to shared `/api/v1` APIs
- this internal control plane follows the refactor architecture and envelope rules

---

## 3. Authentication

All internal endpoints require:

```txt
Authorization: Bearer <ADMIN_PASSWORD>
```

### Rules

- `ADMIN_PASSWORD` must come from environment configuration
- internal routes must reject requests without valid admin bearer auth
- internal routes must not rely on merchant API key auth
- internal routes must not rely on employee runtime JWT auth

### Internal Swagger

Internal docs are served under:

```txt
/docs/internal
```

Internal Swagger must only describe `/internal/*` behavior.

---

## 4. Response Envelope

Internal APIs use the refactor envelope:

### Success

```json
{
  "success": true,
  "data": {},
  "error": null
}
```

### Error

```json
{
  "success": false,
  "data": null,
  "error": {
    "code": "ERROR_CODE",
    "message": "Human readable message"
  }
}
```

### Comment

This is intentionally different from the legacy mobile envelope.

Reason:

- internal control plane is not a legacy mobile compatibility surface
- internal APIs follow the refactor contract style

---

## 5. Internal API Design Principles

### 5.1 Merchant UI Access Must Be Provisioned

Merchant employees must not self-create access to merchant UI.

Therefore:

- employee records are created through internal admin endpoints
- employee credentials are created or reset through internal admin endpoints
- runtime employee login is separate from provisioning

### 5.2 Merchant API Key Is A System Credential

Merchant API key is for:

- merchant system integration
- merchant runtime API access
- service-to-service style use

It is not a human login mechanism for merchant UI staff.

### 5.3 Merchant Employees Are Human Identities

Merchant employees need:

- employee profile
- role
- status
- credentials
- tenant membership

### 5.4 Internal API Owns Provisioning, Not Runtime Sessions

Internal API creates:

- merchant tenants
- merchant employees
- merchant employee credentials

Runtime auth later creates:

- merchant employee UI sessions
- JWTs or equivalent runtime auth tokens

### 5.5 Controllers Must Stay Thin

For implementation:

- route/controller validates and dispatches
- use case owns business action
- repositories/ports isolate persistence

---

## 6. Canonical Internal Error Codes

Recommended internal error codes:

```txt
VALIDATION_ERROR
UNAUTHORIZED
FORBIDDEN
NOT_FOUND
MERCHANT_ALREADY_EXISTS
MERCHANT_NOT_FOUND
MERCHANT_EMPLOYEE_ALREADY_EXISTS
MERCHANT_EMPLOYEE_NOT_FOUND
MERCHANT_EMPLOYEE_SUSPENDED
INVALID_ROLE
INVALID_STATUS_TRANSITION
UNKNOWN_ERROR
```

### Comment

These may share implementation primitives with existing app errors, but the spec should describe the intended behavior clearly.

---

## 7. Resource Model Summary

### Merchant

Represents a merchant tenant.

Suggested internal fields:

- `merchantId`
- `name`
- `apiKey`
- `assetCode`
- `network`
- `status`
- `configJson`
- `createdAt`
- `updatedAt`
- optional `notes`

### MerchantEmployee

Represents a merchant staff member.

Suggested fields:

- `employeeId`
- `merchantId`
- `externalEmployeeId`
- `internalEmployeeId`
- `displayName`
- `phoneNumber`
- `email`
- `role`
- `status`
- `createdAt`
- `updatedAt`

### MerchantEmployeeCredential

Recommended credential record:

```txt
MerchantEmployeeCredential
---------------------------------------------
employeeId
loginIdentifier
passwordHash
mustResetPassword
createdAt
updatedAt
```

### Comment

If later credentials are mapped to a shared runtime auth user table, this internal spec still remains valid conceptually.

---

## 8. Enums

### Merchant Status

```txt
CREATED
ACTIVE
SUSPENDED
DELETED
```

### Merchant Employee Status

```txt
ACTIVE
SUSPENDED
DELETED
```

### Merchant Employee Roles

```txt
OWNER
ADMIN
MANAGER
CASHIER
STAFF
```

### Suggested Role Semantics

- `OWNER`: top merchant operator
- `ADMIN`: merchant administrator
- `MANAGER`: operational manager
- `CASHIER`: limited operational user
- `STAFF`: lowest privileged merchant staff

---

## 9. Internal Provisioning Flow

### Merchant Provisioning Flow

1. Admin calls onboarding endpoint.
2. System validates onboarding config.
3. System creates merchant tenant.
4. System creates merchant API key.
5. System returns merchant credentials.

### Merchant Employee Provisioning Flow

1. Admin selects merchant.
2. Admin creates merchant employee through internal endpoint.
3. System creates merchant employee identity.
4. System creates or resets employee credentials.
5. System marks employee as `mustResetPassword = true`.
6. Employee later signs in through runtime auth.

### Why This Matters

This prevents:

- open signup into merchant UI
- role escalation
- accidental tenant crossover

---

## 10. Endpoint Inventory

This spec organizes endpoints into:

1. Merchant onboarding
2. Merchant management
3. Merchant employee management
4. Merchant employee credential management

---

## 11. Merchant Onboarding Endpoints

### 11.1 POST `/internal/merchant/onboard-config`

### Purpose

Create or reuse a merchant tenant from uploaded onboarding config.

### Status

Already implemented in current backend.

### Request

Uploaded merchant onboarding config.

### Success Response

```json
{
  "success": true,
  "data": {
    "merchantId": "string",
    "apiKey": "string"
  },
  "error": null
}
```

### Error Cases

- `400 VALIDATION_ERROR`
- `401 UNAUTHORIZED`
- `500 UNKNOWN_ERROR`

### Comments

- This creates the merchant tenant, not merchant employees.
- Current implementation is idempotent by `assetCode`.

---

## 12. Merchant Management Endpoints

### 12.1 GET `/internal/merchant`

### Purpose

List onboarded merchants.

### Status

Already implemented in current backend.

### Success Response Shape

```json
{
  "success": true,
  "data": {
    "merchants": []
  },
  "error": null
}
```

### Comments

- Internal operational listing only.
- May include config-related data if MVP chooses operational convenience over strict minimization.

---

### 12.2 GET `/internal/merchant/:merchantId`

### Purpose

Fetch a single merchant detail.

### Success Response Example

```json
{
  "success": true,
  "data": {
    "merchantId": "mrc_123",
    "name": "Drunk Ducks",
    "apiKey": "sk_live_xxx",
    "assetCode": "DDK26",
    "network": "TESTNET",
    "status": "ACTIVE",
    "createdAt": "2026-03-29T00:00:00.000Z",
    "updatedAt": "2026-03-29T00:00:00.000Z"
  },
  "error": null
}
```

### Error Cases

- `401 UNAUTHORIZED`
- `404 MERCHANT_NOT_FOUND`

### Comments

Needed for internal merchant detail pages and employee management context.

---

### 12.3 PATCH `/internal/merchant/:merchantId`

### Purpose

Update editable merchant metadata.

### Allowed Fields

- `name`
- `status`
- `notes`
- optional internal metadata

### Request Example

```json
{
  "name": "Drunk Ducks Yangon",
  "status": "ACTIVE",
  "notes": "Primary merchant tenant"
}
```

### Success Response Example

```json
{
  "success": true,
  "data": {
    "merchantId": "mrc_123",
    "name": "Drunk Ducks Yangon",
    "status": "ACTIVE",
    "updatedAt": "2026-03-29T00:00:00.000Z"
  },
  "error": null
}
```

### Error Cases

- `400 VALIDATION_ERROR`
- `401 UNAUTHORIZED`
- `404 MERCHANT_NOT_FOUND`
- `409 INVALID_STATUS_TRANSITION`

### Comments

This endpoint should not silently allow arbitrary config mutation unless that is explicitly approved later.

---

### 12.4 POST `/internal/merchant/:merchantId/regenerate-api-key`

### Purpose

Rotate merchant runtime API key.

### Success Response Example

```json
{
  "success": true,
  "data": {
    "merchantId": "mrc_123",
    "apiKey": "sk_live_new_xxx",
    "rotatedAt": "2026-03-29T00:00:00.000Z"
  },
  "error": null
}
```

### Error Cases

- `401 UNAUTHORIZED`
- `404 MERCHANT_NOT_FOUND`

### Comments

Operationally important when merchant API keys leak or need scheduled rotation.

---

## 13. Merchant Employee Management Endpoints

### Core Policy

Merchant employees are provisioned internally first.

Public/runtime APIs must not be the only path to create merchant staff identities.

---

### 13.1 GET `/internal/merchant/:merchantId/employees`

### Purpose

List merchant employees for one merchant.

### Success Response Example

```json
{
  "success": true,
  "data": {
    "employees": [
      {
        "employeeId": "emp_001",
        "merchantId": "mrc_123",
        "externalEmployeeId": "EMP-001",
        "internalEmployeeId": "mrc_123:employee:EMP-001",
        "displayName": "Manager One",
        "phoneNumber": "+959123456789",
        "email": "manager@example.com",
        "role": "MANAGER",
        "status": "ACTIVE",
        "mustResetPassword": true,
        "createdAt": "2026-03-29T00:00:00.000Z",
        "updatedAt": "2026-03-29T00:00:00.000Z"
      }
    ]
  },
  "error": null
}
```

### Error Cases

- `401 UNAUTHORIZED`
- `404 MERCHANT_NOT_FOUND`

---

### 13.2 POST `/internal/merchant/:merchantId/employees`

### Purpose

Create and provision a merchant employee.

### Request Example

```json
{
  "externalEmployeeId": "EMP-001",
  "displayName": "Manager One",
  "phoneNumber": "+959123456789",
  "email": "manager@example.com",
  "role": "MANAGER",
  "loginIdentifier": "manager.one",
  "temporaryPassword": "TempPass123!"
}
```

### Required Fields

- `externalEmployeeId`
- `displayName`
- one of:
  - `phoneNumber`
  - `email`
  - `loginIdentifier`
- `role`
- `temporaryPassword`

### Success Response Example

```json
{
  "success": true,
  "data": {
    "employeeId": "emp_001",
    "merchantId": "mrc_123",
    "externalEmployeeId": "EMP-001",
    "internalEmployeeId": "mrc_123:employee:EMP-001",
    "displayName": "Manager One",
    "role": "MANAGER",
    "status": "ACTIVE",
    "loginIdentifier": "manager.one",
    "mustResetPassword": true
  },
  "error": null
}
```

### Error Cases

- `400 VALIDATION_ERROR`
- `401 UNAUTHORIZED`
- `404 MERCHANT_NOT_FOUND`
- `409 MERCHANT_EMPLOYEE_ALREADY_EXISTS`
- `409 INVALID_ROLE`

### Comments

- This is the most important missing internal endpoint.
- It should be the main path that solves the “anyone can access merchant UI” problem.

---

### 13.3 GET `/internal/merchant/:merchantId/employees/:employeeId`

### Purpose

Fetch a single merchant employee detail.

### Success Response Example

```json
{
  "success": true,
  "data": {
    "employeeId": "emp_001",
    "merchantId": "mrc_123",
    "externalEmployeeId": "EMP-001",
    "internalEmployeeId": "mrc_123:employee:EMP-001",
    "displayName": "Manager One",
    "phoneNumber": "+959123456789",
    "email": "manager@example.com",
    "role": "MANAGER",
    "status": "ACTIVE",
    "mustResetPassword": true,
    "createdAt": "2026-03-29T00:00:00.000Z",
    "updatedAt": "2026-03-29T00:00:00.000Z"
  },
  "error": null
}
```

### Error Cases

- `401 UNAUTHORIZED`
- `404 MERCHANT_NOT_FOUND`
- `404 MERCHANT_EMPLOYEE_NOT_FOUND`

---

### 13.4 PATCH `/internal/merchant/:merchantId/employees/:employeeId`

### Purpose

Update merchant employee metadata and role.

### Editable Fields

- `displayName`
- `phoneNumber`
- `email`
- `role`
- `status`

### Request Example

```json
{
  "displayName": "Manager One Updated",
  "phoneNumber": "+959111111111",
  "role": "ADMIN",
  "status": "ACTIVE"
}
```

### Success Response Example

```json
{
  "success": true,
  "data": {
    "employeeId": "emp_001",
    "displayName": "Manager One Updated",
    "phoneNumber": "+959111111111",
    "role": "ADMIN",
    "status": "ACTIVE",
    "updatedAt": "2026-03-29T00:00:00.000Z"
  },
  "error": null
}
```

### Error Cases

- `400 VALIDATION_ERROR`
- `401 UNAUTHORIZED`
- `404 MERCHANT_NOT_FOUND`
- `404 MERCHANT_EMPLOYEE_NOT_FOUND`
- `409 INVALID_ROLE`
- `409 INVALID_STATUS_TRANSITION`

---

### 13.5 POST `/internal/merchant/:merchantId/employees/:employeeId/suspend`

### Purpose

Suspend merchant employee access.

### Request Example

```json
{
  "reason": "Role revoked"
}
```

### Success Response Example

```json
{
  "success": true,
  "data": {
    "employeeId": "emp_001",
    "status": "SUSPENDED",
    "updatedAt": "2026-03-29T00:00:00.000Z"
  },
  "error": null
}
```

### Error Cases

- `401 UNAUTHORIZED`
- `404 MERCHANT_NOT_FOUND`
- `404 MERCHANT_EMPLOYEE_NOT_FOUND`
- `409 INVALID_STATUS_TRANSITION`

### Comment

Suspended employees must not be able to sign in to merchant UI.

---

### 13.6 POST `/internal/merchant/:merchantId/employees/:employeeId/activate`

### Purpose

Re-activate a suspended merchant employee.

### Success Response Example

```json
{
  "success": true,
  "data": {
    "employeeId": "emp_001",
    "status": "ACTIVE",
    "updatedAt": "2026-03-29T00:00:00.000Z"
  },
  "error": null
}
```

### Error Cases

- `401 UNAUTHORIZED`
- `404 MERCHANT_NOT_FOUND`
- `404 MERCHANT_EMPLOYEE_NOT_FOUND`
- `409 INVALID_STATUS_TRANSITION`

---

### 13.7 DELETE `/internal/merchant/:merchantId/employees/:employeeId`

### Purpose

Delete or logically deactivate a merchant employee.

### Recommended Semantics

Prefer soft delete:

- set `status = DELETED`
- preserve auditability

### Success Response Example

```json
{
  "success": true,
  "data": {
    "employeeId": "emp_001",
    "status": "DELETED",
    "updatedAt": "2026-03-29T00:00:00.000Z"
  },
  "error": null
}
```

### Error Cases

- `401 UNAUTHORIZED`
- `404 MERCHANT_NOT_FOUND`
- `404 MERCHANT_EMPLOYEE_NOT_FOUND`

---

## 14. Merchant Employee Credential Management Endpoints

This section governs human staff credentials, not merchant API keys.

---

### 14.1 POST `/internal/merchant/:merchantId/employees/:employeeId/reset-password`

### Purpose

Reset merchant employee password.

### Request Example

```json
{
  "temporaryPassword": "NewTemp123!"
}
```

### Success Response Example

```json
{
  "success": true,
  "data": {
    "employeeId": "emp_001",
    "mustResetPassword": true,
    "resetAt": "2026-03-29T00:00:00.000Z"
  },
  "error": null
}
```

### Error Cases

- `400 VALIDATION_ERROR`
- `401 UNAUTHORIZED`
- `404 MERCHANT_NOT_FOUND`
- `404 MERCHANT_EMPLOYEE_NOT_FOUND`

---

### 14.2 POST `/internal/merchant/:merchantId/employees/:employeeId/regenerate-credentials`

### Purpose

Regenerate employee credential bootstrap data.

### Use Cases

- onboarding reset
- lost credentials
- suspected compromise

### Success Response Example

```json
{
  "success": true,
  "data": {
    "employeeId": "emp_001",
    "loginIdentifier": "manager.one",
    "mustResetPassword": true,
    "regeneratedAt": "2026-03-29T00:00:00.000Z"
  },
  "error": null
}
```

### Comment

Optional if `reset-password` fully satisfies operational needs, but useful for explicit bootstrap flows.

---

## 15. Runtime Login Linkage

Merchant employees should not authenticate to merchant UI through internal endpoints.

Recommended runtime flow:

1. Admin provisions employee internally.
2. Employee receives login identifier and temporary password.
3. Employee signs in through shared runtime auth.
4. Runtime returns JWT/session.
5. Merchant UI uses runtime session for protected access.

### Important Separation

- internal API provisions humans
- runtime auth authenticates humans
- merchant API key authenticates systems

---

## 16. Merchant Owner Bootstrap Recommendation

Recommended MVP option:

- after merchant onboarding, admin immediately creates the first `OWNER` employee

Benefits:

- merchant UI access can start right away
- avoids orphaned merchant tenants with no human operator
- keeps control plane simple

Optional future enhancement:

- `POST /internal/merchant/onboard-config` may accept an additional owner bootstrap payload

Example:

```json
{
  "merchantOwner": {
    "displayName": "Owner One",
    "phoneNumber": "+959123456789",
    "email": "owner@example.com",
    "loginIdentifier": "owner.one"
  }
}
```

This is optional and should not be assumed unless explicitly implemented.

---

## 17. Suggested Logging Rules

Internal audit logs should capture:

- admin action type
- merchantId
- employeeId if relevant
- timestamp
- role/status changes

Never log:

- raw passwords
- password hashes
- secret keys
- full sensitive credential payloads

Recommended events:

```txt
merchant_onboarded
merchant_updated
merchant_api_key_rotated
merchant_employee_created
merchant_employee_updated
merchant_employee_suspended
merchant_employee_activated
merchant_employee_deleted
merchant_employee_password_reset
```

---

## 18. Suggested Build Order

### Phase 1

- keep current onboarding endpoints
- add merchant detail endpoint
- add employee list endpoint
- add employee create endpoint

### Phase 2

- add employee detail endpoint
- add employee update endpoint
- add employee suspend endpoint
- add employee activate endpoint
- add employee password reset endpoint

### Phase 3

- add merchant update endpoint
- add merchant API key rotation endpoint
- add employee delete/logical delete endpoint

---

## 19. Open Decisions

### 19.1 Credential Storage Model

Choose one:

- separate `MerchantEmployeeCredential` model
- shared auth user table
- merchant employee mapped to shared user entity

### 19.2 Runtime Login Endpoint

Choose one:

- reuse legacy `/signin`
- merchant-specific runtime sign-in endpoint
- bootstrap through invite/reset then shared auth sign-in

### 19.3 Public Runtime Role Of `/api/v1/employees/register`

Need explicit decision:

- keep it public/runtime
- keep as compatibility helper only
- deprecate it once internal employee provisioning exists

### 19.4 Admin-Only Forever Or Delegated Merchant Admin Later

MVP-safe default:

- platform admin provisions merchant employees

Possible later extension:

- merchant `OWNER` or `ADMIN` manages subordinate staff

---

## 20. Summary

The internal API should become the secure provisioning layer for:

- merchant tenants
- merchant runtime credentials
- merchant employees
- merchant employee credentials

This is the main safeguard against unauthorized merchant UI access.

The final separation should be:

- internal API provisions merchants and staff
- runtime API authenticates and serves business use cases
- merchant API key authenticates systems
- employee credentials authenticate humans
