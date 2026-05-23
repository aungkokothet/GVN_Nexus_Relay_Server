# Merchant Runtime API Specs

## 0. Purpose

This document defines the **merchant employee runtime API** used by the merchant web UI and any future merchant staff clients.

This API is intentionally separate from:

- mobile/customer APIs under `/api/v1/*`
- internal admin/control-plane APIs under `/internal/*`

The goal is to prevent merchant staff behavior from being mixed into the legacy mobile contract.

---

## 1. Scope

Base namespace:

```txt
/api/v1/merchant/*
```

This runtime surface is for:

- merchant owners
- merchant admins
- merchant managers
- merchant cashiers
- merchant staff

This runtime surface is not for:

- platform admin provisioning
- merchant onboarding
- legacy mobile customer flows
- direct machine-to-machine merchant integration by API key alone

---

## 2. Relationship To Other Specs

This document should be interpreted together with:

- `api_spec.md`
- `internalAPIspecs.md`
- `MerchantDataModels.md`
- `corrections.md`
- `tasks.md`

### Boundary Summary

- `/internal/*` provisions merchants and merchant employees
- `/api/v1/*` remains the legacy/mobile-oriented customer surface
- `/api/v1/merchant/*` is the merchant UI runtime surface

---

## 3. Authentication Model

Merchant employees do **not** log in with merchant API keys.

Merchant employees authenticate with:

- `merchantCode` or equivalent tenant identifier
- `loginIdentifier`
- `password`

After successful login, the runtime API returns a merchant employee JWT.

### Merchant Runtime Bearer Token

Authenticated merchant runtime requests use:

```txt
Authorization: Bearer <merchant_employee_jwt>
```

### Credential Sources

- merchant tenant is provisioned through internal admin APIs
- merchant employee is provisioned through internal admin APIs
- employee credential is created or reset through internal admin APIs
- merchant runtime auth validates those credentials and returns a JWT/session

### Important Separation

- `ADMIN_PASSWORD` authenticates platform admins
- merchant `apiKey` authenticates system integration use cases
- merchant employee JWT authenticates humans in merchant UI

---

## 4. Response Envelope

For merchant runtime APIs, the recommended envelope is:

```json
{
  "code": "SUCCESS",
  "message": "Operation completed successfully",
  "token": "optional-jwt",
  "count": 0,
  "data": {}
}
```

### Why

This keeps the merchant UI contract stylistically compatible with the legacy mobile contract while still separating route namespaces.

### Notes

- `token` is only populated on auth endpoints or token refresh endpoints
- `count` is used for list endpoints
- `data` is an object for single resources or an array for collection results

---

## 5. Security Rules

### 5.1 No Open Employee Signup

Merchant employees must not self-register from the public merchant UI.

Allowed path:

1. platform admin provisions merchant employee internally
2. platform admin shares bootstrap credentials
3. employee logs in through merchant runtime auth
4. employee changes password on first login

### 5.2 Tenant Isolation

Every merchant runtime JWT must contain tenant context:

- `merchantId`
- `employeeId`
- `internalEmployeeId`
- `role`
- `status`

Every protected merchant runtime action must enforce merchant scoping.

### 5.3 Suspended Or Deleted Employees

Employees with status:

- `SUSPENDED`
- `DELETED`

must not be able to log in or continue protected runtime access.

### 5.4 Merchant API Key Is Not UI Auth

The merchant API key must not be used as the login credential for the merchant frontend.

---

## 6. Core Merchant Runtime Identity

### MerchantEmployeeSession

Recommended JWT/session claims:

```json
{
  "sub": "employeeId",
  "merchantId": "merchantId",
  "internalEmployeeId": "merchantId:employee:externalEmployeeId",
  "role": "ADMIN",
  "status": "ACTIVE"
}
```

### Merchant Runtime Profile

Recommended shape returned by auth/profile endpoints:

```json
{
  "employeeId": "string",
  "merchantId": "string",
  "internalEmployeeId": "string",
  "displayName": "string",
  "email": "string",
  "phoneNumber": "string",
  "role": "OWNER|ADMIN|MANAGER|CASHIER|STAFF",
  "status": "ACTIVE|SUSPENDED|DELETED",
  "mustResetPassword": true,
  "merchant": {
    "merchantId": "string",
    "name": "string",
    "assetCode": "string",
    "status": "ACTIVE"
  }
}
```

---

## 7. Merchant Runtime Endpoint Inventory

This spec defines four groups:

1. auth/session endpoints
2. merchant self-context endpoints
3. merchant customer management endpoints
4. merchant operational endpoints

---

## 8. Auth And Session Endpoints

### 8.1 POST `/api/v1/merchant/auth/login`

### Purpose

Authenticate a merchant employee into the merchant UI.

### Request Example

```json
{
  "merchantCode": "DDK26",
  "loginIdentifier": "manager.one",
  "password": "TempPass123!"
}
```

### Success Response Example

```json
{
  "code": "SUCCESS",
  "message": "Login successful",
  "token": "jwt_token_here",
  "count": 1,
  "data": {
    "employeeId": "emp_001",
    "merchantId": "mrc_123",
    "internalEmployeeId": "mrc_123:employee:EMP-001",
    "displayName": "Manager One",
    "email": "manager@example.com",
    "phoneNumber": "+959123456789",
    "role": "MANAGER",
    "status": "ACTIVE",
    "mustResetPassword": true,
    "merchant": {
      "merchantId": "mrc_123",
      "name": "Drunk Ducks",
      "assetCode": "DDK26",
      "status": "ACTIVE"
    }
  }
}
```

### Error Cases

- `INVALID_CREDENTIALS`
- `MERCHANT_NOT_FOUND`
- `MERCHANT_INACTIVE`
- `MERCHANT_EMPLOYEE_NOT_FOUND`
- `MERCHANT_EMPLOYEE_SUSPENDED`
- `PASSWORD_RESET_REQUIRED`

### Comments

- `merchantCode` should resolve the merchant tenant. For MVP this can map to `assetCode`.
- `loginIdentifier` is resolved within the merchant tenant, not globally.

---

### 8.2 GET `/api/v1/merchant/auth/me`

### Purpose

Return the currently authenticated merchant employee and merchant context.

### Auth

Merchant employee JWT required.

### Success Response Example

```json
{
  "code": "SUCCESS",
  "message": "Profile fetched successfully",
  "token": "",
  "count": 1,
  "data": {
    "employeeId": "emp_001",
    "merchantId": "mrc_123",
    "internalEmployeeId": "mrc_123:employee:EMP-001",
    "displayName": "Manager One",
    "role": "MANAGER",
    "status": "ACTIVE",
    "mustResetPassword": false,
    "merchant": {
      "merchantId": "mrc_123",
      "name": "Drunk Ducks",
      "assetCode": "DDK26",
      "status": "ACTIVE"
    }
  }
}
```

---

### 8.3 POST `/api/v1/merchant/auth/change-password`

### Purpose

Allow a logged-in merchant employee to change password.

### Request Example

```json
{
  "currentPassword": "TempPass123!",
  "newPassword": "StrongPass456!"
}
```

### Success Response Example

```json
{
  "code": "SUCCESS",
  "message": "Password changed successfully",
  "token": "",
  "count": 1,
  "data": {
    "employeeId": "emp_001",
    "mustResetPassword": false
  }
}
```

### Error Cases

- `INVALID_CREDENTIALS`
- `WEAK_PASSWORD`
- `UNAUTHORIZED`

### Comments

- this is required for first-login password reset flow
- successful change should clear `mustResetPassword`

---

### 8.4 POST `/api/v1/merchant/auth/logout`

### Purpose

Terminate the current merchant employee session.

### Comment

For MVP with stateless JWT this may simply be a frontend token discard event, but the endpoint is still useful for contract clarity.

---

## 9. Merchant Self-Context Endpoints

### 9.1 GET `/api/v1/merchant/settings`

### Purpose

Return merchant runtime settings needed by the merchant UI.

### Suggested Response Data

```json
{
  "merchantId": "mrc_123",
  "merchantName": "Drunk Ducks",
  "assetCode": "DDK26",
  "network": "Mainnet",
  "employeeRole": "ADMIN",
  "features": {
    "customers": true,
    "orders": false,
    "cards": false
  }
}
```

### Comment

This is a merchant employee runtime view, not the same thing as internal merchant detail.

---

### 9.2 GET `/api/v1/merchant/balance`

### Purpose

Return merchant-facing balance information for the tenant.

### Notes

- source of truth should follow corrected wallet/ledger architecture
- if balance is derived from Stellar, this endpoint should query Stellar-facing services, not an internal ledger table

---

## 10. Merchant Customer Management Endpoints

These endpoints are the merchant UI equivalents of customer operations.

They should not be mixed into the mobile contract namespace.

### 10.1 GET `/api/v1/merchant/customers`

### Purpose

List customers belonging to the authenticated merchant tenant.

### Query Parameters

- `page`
- `pageSize`
- `search`
- `status` if customer lifecycle is introduced later

### Success Response Example

```json
{
  "code": "SUCCESS",
  "message": "Customers fetched successfully",
  "token": "",
  "count": 2,
  "data": [
    {
      "customerId": "mc_001",
      "externalCustomerId": "CUS-001",
      "internalUserId": "mrc_123:CUS-001",
      "displayName": "Customer One",
      "phoneNumber": "+959111111111",
      "email": "customer1@example.com",
      "walletCreated": true
    },
    {
      "customerId": "mc_002",
      "externalCustomerId": "CUS-002",
      "internalUserId": "mrc_123:CUS-002",
      "displayName": "Customer Two",
      "phoneNumber": "+959222222222",
      "email": "customer2@example.com",
      "walletCreated": false
    }
  ]
}
```

---

### 10.2 POST `/api/v1/merchant/customers`

### Purpose

Create or register a merchant customer from merchant UI.

### Request Example

```json
{
  "externalCustomerId": "CUS-001",
  "displayName": "Customer One",
  "phoneNumber": "+959111111111",
  "email": "customer1@example.com"
}
```

### Comments

- this is the merchant UI-facing successor to the current provisional customer registration route
- implementation may reuse the existing customer registration use case underneath

---

### 10.3 POST `/api/v1/merchant/customers/import`

### Purpose

Bulk import customers for one merchant tenant.

### Request Example

```json
{
  "customers": [
    {
      "externalCustomerId": "CUS-001",
      "displayName": "Customer One",
      "phoneNumber": "+959111111111",
      "email": "customer1@example.com"
    }
  ]
}
```

---

### 10.4 POST `/api/v1/merchant/customers/export`

### Purpose

Export merchant customer data for merchant operations.

### Comment

This stays under merchant namespace because it is an authenticated merchant employee operation, not a mobile customer operation.

---

## 11. Merchant Employee Management Endpoints

These are runtime merchant UI endpoints for viewing staff context.

For MVP, internal admin APIs remain the source of creation and reset actions.

### 11.1 GET `/api/v1/merchant/employees`

### Purpose

List merchant employees visible to authorized merchant roles.

### Auth

Requires merchant employee JWT with `OWNER` or `ADMIN` role.

### Comment

This is different from `/internal/merchant/:merchantId/employees`.
The internal route is admin-control-plane.
This route is a merchant runtime management view.

---

### 11.2 GET `/api/v1/merchant/employees/me`

### Purpose

Return the currently logged-in employee profile.

### Comment

This may overlap with `/auth/me`, but some teams prefer a dedicated employee profile endpoint.

---

## 12. Role And Permission Guidance

Recommended MVP permission model:

- `OWNER`
  - full merchant runtime access
- `ADMIN`
  - manage customers
  - view merchant employees
  - operational access
- `MANAGER`
  - customer and operational workflows
- `CASHIER`
  - limited customer/runtime operations
- `STAFF`
  - narrow access only

### Important

Role checks belong in merchant runtime authorization, not in internal admin provisioning alone.

---

## 13. Recommended Implementation Order

### Phase 1

- `POST /api/v1/merchant/auth/login`
- `GET /api/v1/merchant/auth/me`
- `POST /api/v1/merchant/auth/change-password`

### Phase 2

- `GET /api/v1/merchant/settings`
- `GET /api/v1/merchant/customers`
- `POST /api/v1/merchant/customers`

### Phase 3

- `POST /api/v1/merchant/customers/import`
- `POST /api/v1/merchant/customers/export`
- `GET /api/v1/merchant/balance`

### Phase 4

- merchant runtime employee management endpoints
- role-specific UI authorization refinements

---

## 14. Transitional Compatibility Notes

Current code already contains provisional endpoints:

- `POST /api/v1/customers/register`
- `POST /api/v1/employees/register`

Recommended interpretation:

- keep them temporarily as implementation helpers or compatibility endpoints
- do not use them as the long-term merchant UI contract
- new merchant frontend should target `/api/v1/merchant/*`

---

## 15. Summary

The intended route separation is:

- `/internal/*` for admin provisioning
- `/api/v1/*` for mobile/customer legacy contract
- `/api/v1/merchant/*` for merchant employee runtime/UI contract

This keeps:

- mobile compatibility intact
- merchant UI auth secure
- merchant frontend development clearer
- future Swagger separation easier to maintain
