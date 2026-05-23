# Requirements Document

## Introduction

This system is a clean-architecture, API-only backend for a merchant loyalty platform. It exposes two API surfaces: an internal control-plane API (admin-authenticated) for onboarding merchants, and a public execution API (merchant API-key authenticated) for registering customers and employees scoped to a merchant. The system also models a Wallet bounded context for Stellar-based loyalty point wallets, with lifecycle management (create, activate, suspend, delete) and balance/payment operations.

## Glossary

- **System**: The LoyaltyApp API backend service.
- **Merchant**: A business entity onboarded onto the platform, identified by a unique asset code and authenticated via an API key.
- **MerchantOnboardingConfig**: A JSON document describing a merchant's business profile, loyalty program, Stellar system accounts, and network settings.
- **AssetCode**: A unique Stellar asset code that identifies a merchant's loyalty token (e.g., `FTLP26Mar26`).
- **ApiKey**: A secret bearer token (`sk_live_...`) issued to a merchant at onboarding time, used to authenticate public API requests.
- **MerchantCustomer**: A customer record scoped to a specific merchant, linked to an external customer identifier from the merchant's own system.
- **MerchantEmployee**: An employee record scoped to a specific merchant, linked to an external employee identifier and assigned a role.
- **ExternalCustomerId**: An opaque identifier for a customer as known in the merchant's own system.
- **ExternalEmployeeId**: An opaque identifier for an employee as known in the merchant's own system.
- **InternalUserId**: A platform-canonical identifier for a customer, formed as `{merchantId}:{externalCustomerId}`.
- **InternalEmployeeId**: A platform-canonical identifier for an employee, formed as `{merchantId}:employee:{externalEmployeeId}`.
- **MerchantActorStatus**: Lifecycle state of a customer or employee: `ACTIVE`, `SUSPENDED`, or `DELETED`.
- **MerchantEmployeeRole**: Role assigned to an employee: `OWNER`, `ADMIN`, `MANAGER`, `CASHIER`, or `STAFF`.
- **Wallet**: A Stellar-network wallet record associated with a platform user, holding a public key and lifecycle status.
- **WalletStatus**: Lifecycle state of a wallet: `CREATED`, `ACTIVE`, `SUSPENDED`, or `DELETED`.
- **WalletNetwork**: The Stellar network a wallet operates on: `TESTNET` or `MAINNET`.
- **WalletType**: Classification of a wallet: `USER`, `ISSUER`, `TREASURY`, or `SYSTEM`.
- **ResponseEnvelope**: A standard JSON wrapper for all API responses with a `success` boolean and either a `data` or `error` payload.
- **AdminPassword**: A server-side secret used to authenticate internal control-plane requests via Bearer token or HTTP Basic auth.
- **AppError**: A typed application error carrying an `ErrorCode`, HTTP status code, and optional details.

---

## Requirements

### Requirement 1 – Merchant Onboarding

**User Story:** As a platform administrator, I want to onboard a merchant from a Loyalty Dapp config file, so that the merchant receives a unique API key and can begin using the platform.

#### Acceptance Criteria

1. WHEN an admin submits a valid `MerchantOnboardingConfig` to `POST /internal/merchant/onboard-config`, THE System SHALL validate the config against the full onboarding schema and create a new `Merchant` record with a generated UUID and a unique `sk_live_` prefixed API key.
2. WHEN an admin submits a `MerchantOnboardingConfig` whose `assetCode` already exists, THE System SHALL return the existing merchant's `merchantId` and `apiKey` without creating a duplicate record.
3. WHEN an admin submits an onboarding config with a missing or invalid required field, THE System SHALL return a `400` response with error code `VALIDATION_ERROR` and field-level details.
4. WHEN a request to `POST /internal/merchant/onboard-config` is made without a valid admin bearer token, THE System SHALL return a `401` response with error code `UNAUTHORIZED`.
5. THE System SHALL store the full `MerchantOnboardingConfig` as a JSON string in the `configJson` field of the `Merchant` record.

---

### Requirement 2 – Merchant Listing

**User Story:** As a platform administrator, I want to list all onboarded merchants, so that I can audit the platform's merchant accounts.

#### Acceptance Criteria

1. WHEN an admin sends `GET /internal/merchant`, THE System SHALL return all `Merchant` records ordered by `createdAt` descending, each including `merchantId`, `name`, `apiKey`, `assetCode`, `network`, `createdAt`, `updatedAt`, and the parsed `config` object.
2. WHEN a request to `GET /internal/merchant` is made without a valid admin bearer token, THE System SHALL return a `401` response with error code `UNAUTHORIZED`.

---

### Requirement 3 – Merchant Authentication

**User Story:** As a merchant, I want my API requests to be authenticated by my API key, so that only my authorized system can register customers and employees.

#### Acceptance Criteria

1. WHEN a public API request includes a `Bearer` token that matches a known merchant's `apiKey`, THE System SHALL resolve and attach the `Merchant` record to the request context.
2. WHEN a public API request includes a `Bearer` token that does not match any merchant's `apiKey`, THE System SHALL return a `401` response with error code `UNAUTHORIZED`.
3. WHEN a public API request omits the `Authorization` header entirely, THE System SHALL return a `401` response with error code `UNAUTHORIZED`.

---

### Requirement 4 – Customer Registration

**User Story:** As a merchant, I want to register or resolve a customer by external ID, so that I can associate loyalty activity with a canonical platform identity.

#### Acceptance Criteria

1. WHEN a merchant sends a valid `POST /api/v1/customers/register` request with a new `externalCustomerId`, THE System SHALL create a `MerchantCustomer` record with status `ACTIVE` and an `internalUserId` of the form `{merchantId}:{externalCustomerId}`.
2. WHEN a merchant sends `POST /api/v1/customers/register` with an `externalCustomerId` that already exists for that merchant, THE System SHALL update the customer's `displayName`, `phoneNumber`, `email`, and `metadataJson` fields and return the existing record.
3. WHEN a customer registration response is returned, THE System SHALL include the customer's associated wallet information (existence flag, `walletId`, `publicKey`, `status`, `network`) by looking up the wallet by `internalUserId`.
4. WHEN a customer registration request omits `externalCustomerId`, THE System SHALL return a `400` response with error code `VALIDATION_ERROR`.
5. WHEN a customer registration request includes an `email` field, THE System SHALL validate that the value is a well-formed email address and return `VALIDATION_ERROR` if it is not.

---

### Requirement 5 – Employee Registration

**User Story:** As a merchant, I want to register or resolve an employee by external ID, so that I can manage staff access and roles within the loyalty platform.

#### Acceptance Criteria

1. WHEN a merchant sends a valid `POST /api/v1/employees/register` request with a new `externalEmployeeId`, THE System SHALL create a `MerchantEmployee` record with the specified role (defaulting to `STAFF`) and an `internalEmployeeId` of the form `{merchantId}:employee:{externalEmployeeId}`.
2. WHEN a merchant sends `POST /api/v1/employees/register` with an `externalEmployeeId` that already exists for that merchant, THE System SHALL update the employee's `role`, `displayName`, `phoneNumber`, `email`, and `metadataJson` fields and return the existing record.
3. WHEN an employee registration request omits `externalEmployeeId`, THE System SHALL return a `400` response with error code `VALIDATION_ERROR`.
4. WHEN an employee registration request includes a `role` field, THE System SHALL accept only values from the set `OWNER`, `ADMIN`, `MANAGER`, `CASHIER`, `STAFF` and return `VALIDATION_ERROR` for any other value.

---

### Requirement 6 – Wallet Lifecycle Management

**User Story:** As a platform service, I want to manage the full lifecycle of a user's Stellar wallet, so that loyalty point wallets can be created, activated, suspended, and deleted in a controlled way.

#### Acceptance Criteria

1. WHEN a wallet is created, THE System SHALL assign it status `CREATED`, associate it with a `userId`, and record its `publicKey`, `network`, and `walletType`.
2. WHEN `activate` is called on a wallet with status `CREATED` or `SUSPENDED`, THE System SHALL transition the wallet to status `ACTIVE` and clear any `suspendedReason`.
3. WHEN `suspend` is called on a wallet with a non-empty reason string, THE System SHALL transition the wallet to status `SUSPENDED` and record the `suspendedReason`.
4. WHEN `suspend` is called with an empty or whitespace-only reason string, THE System SHALL throw a `VALIDATION_ERROR`.
5. WHEN `markDeleted` is called on a wallet, THE System SHALL transition the wallet to status `DELETED` regardless of current status.
6. WHEN `activate` or `suspend` is called on a wallet with status `DELETED`, THE System SHALL throw a `WALLET_DELETED` error.
7. WHEN `canSend` is evaluated on a wallet, THE System SHALL return `true` only if the wallet status is `ACTIVE`.

---

### Requirement 7 – Error Handling and Response Envelope

**User Story:** As an API consumer, I want all responses to follow a consistent envelope format, so that I can reliably parse success and error responses.

#### Acceptance Criteria

1. THE System SHALL wrap all successful responses in a `ResponseEnvelope` with `success: true` and a `data` field.
2. WHEN an `AppError` is thrown during request handling, THE System SHALL return an HTTP response with the error's `statusCode` and a `ResponseEnvelope` with `success: false`, the error `code`, and `message`.
3. WHEN an unexpected (non-`AppError`) exception is thrown during request handling, THE System SHALL return a `500` response with error code `UNKNOWN_ERROR`.

---

### Requirement 8 – Admin Authentication Methods

**User Story:** As a platform administrator, I want to authenticate to internal APIs using either a Bearer token or HTTP Basic credentials, so that I can access the control plane from different tooling contexts.

#### Acceptance Criteria

1. WHEN an internal API request includes an `Authorization: Bearer {ADMIN_PASSWORD}` header, THE System SHALL grant access.
2. WHEN an internal API request includes an `Authorization: Basic {base64(admin:{ADMIN_PASSWORD})}` header, THE System SHALL grant access.
3. WHEN an internal docs request includes a valid session cookie set by a prior authenticated request, THE System SHALL grant access without re-presenting credentials.
4. WHEN `ADMIN_PASSWORD` is not set in the environment, THE System SHALL return a `500` response with error code `UNKNOWN_ERROR`.

---

### Requirement 9 – Config Parsing and Serialization

**User Story:** As a platform operator, I want merchant onboarding configs to be parsed and stored faithfully, so that the full config can be retrieved and re-used without data loss.

#### Acceptance Criteria

1. WHEN a `MerchantOnboardingConfig` is parsed from a JSON payload, THE System SHALL validate all required fields and their types according to the schema.
2. WHEN a valid `MerchantOnboardingConfig` is serialized to `configJson` and later deserialized, THE System SHALL produce an object equivalent to the original input.
