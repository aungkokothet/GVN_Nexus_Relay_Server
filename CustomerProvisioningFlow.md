# Customer Provisioning Flow

This document captures the full customer lifecycle that the backend SaaS, Merchant UI, LoyaltyDapp, and mobile app need to support together.

It is intended to be a design anchor for:
- data modeling
- merchant runtime APIs
- Merchant UI customer screens
- DApp export/import contracts
- mobile wallet provisioning behavior

## Goal

Support this complete round-trip:

1. Customer signs up in the mobile app.
2. Customer appears in Merchant UI as a registered customer.
3. Merchant exports customers from Merchant UI to LoyaltyDapp.
4. LoyaltyDapp creates and provisions wallets and initial balances.
5. LoyaltyDapp exports customer access packages back out.
6. Merchant uploads those activation results back into SaaS through Merchant UI.
7. Mobile app signs in and receives provisioned wallet credentials.
8. Mobile app then talks to NowNodes/Stellar directly for balance, send, receive, and related wallet actions.

## System roles

- SaaS backend:
  - owns merchant-scoped customer identity
  - stores provisioning state
  - exposes customer management APIs
  - provides wallet credentials to the authenticated mobile user
  - does not execute blockchain transactions in the target architecture

- Merchant UI:
  - shows all customers for a merchant
  - includes mobile-registered customers
  - supports customer CRUD
  - exports selected customers to LoyaltyDapp
  - imports activation/provisioning results from LoyaltyDapp

- LoyaltyDapp:
  - creates customer wallets
  - performs activation/setup
  - may create initial points/trustline/funding as part of provisioning
  - exports customer access artifacts back to the merchant

- Mobile app:
  - signs up and signs in with app credentials
  - receives provisioned wallet credentials from SaaS after activation
  - uses NowNodes/Stellar directly after provisioning for balance and transfers

## Current evidence in this repo

- Mobile signup exists:
  - `POST /api/v1/SignUp`
  - `POST /api/v1/signin`
- Mobile signup currently creates a `MobileAppUser` and then upserts a `MerchantCustomer`.
- Merchant runtime spec already expects customer list/create/import/export endpoints under `/api/v1/merchant/*`.
- Tasks already call out:
  - `GET /wallet/credentials`
  - `GET /api/v1/merchant/customers`
  - `POST /api/v1/merchant/customers`
  - `POST /api/v1/merchant/customers/import`
  - `POST /api/v1/merchant/customers/export`
  - `POST /api/v1/merchant/customers/credentials/import`

## End-to-end flow

### Phase 1. Mobile registration

1. Mobile app calls `POST /api/v1/SignUp`.
2. Backend authenticates merchant using merchant API key.
3. Backend creates `MobileAppUser`.
4. Backend upserts `MerchantCustomer` for that merchant.
5. The customer is now in SaaS as `registered`, even if wallet provisioning has not happened yet.

Current implementation detail:
- `MerchantCustomer.externalCustomerId = MobileAppUser.id`
- `MerchantCustomer.internalUserId = {merchantId}:{mobileUser.id}`

### Phase 2. Merchant customer visibility

Merchant UI Customers page should list:
- customers created from mobile signup
- customers created manually from Merchant UI
- imported customers if bulk import is supported

This means `GET /api/v1/merchant/customers` must read from the canonical merchant customer table, not from a frontend-only local state model.

### Phase 3. Export to LoyaltyDapp

Merchant selects customers in Merchant UI and exports them to LoyaltyDapp.

Observed sample export shape from merchant side:

```csv
customerId,name,phone,email,refId1,refId2,status,pointsBalance,totalPointsEarned,totalPointsRedeemed,lastActivityAt,createdAt
```

Implication:
- SaaS needs a stable export projection for merchant customers.
- The export contract must be preserved even if internal tables evolve.

### Phase 4. Wallet provisioning in LoyaltyDapp

LoyaltyDapp uses the export to:
- create wallet
- provision access
- handle setup steps needed for loyalty usage
- create or seed initial points if required by the business flow

This matches the repo docs that place wallet creation/setup in DApp, not in the backend.

### Phase 5. Export from LoyaltyDapp back to merchant

Observed DApp return package shape:
- one file per customer
- includes customer identity plus wallet access data

Fields observed in sample files:
- customer name
- customer id
- phone
- public key
- secret
- recovery phrase
- derivation path
- asset code

Important:
- these are highly sensitive credentials
- SaaS must treat imported wallet secrets as encrypted-at-rest data if stored
- the architecture should minimize how often these secrets are exposed after import

### Phase 6. Import activation/provisioning results into SaaS

Merchant uploads the DApp-generated output back through Merchant UI.

This import step should:
- match each access package to the correct merchant customer
- mark the customer as provisioned/activated
- persist wallet identity needed by mobile runtime
- securely store encrypted secret material if SaaS is the wallet credential provider
- update customer status so Merchant UI reflects activation

This is the missing operational bridge between:
- Merchant UI export
- DApp provisioning
- mobile post-login wallet usage

### Phase 7. Mobile signin after provisioning

When the mobile user signs in:

1. Mobile app authenticates with `/api/v1/signin`.
2. SaaS resolves the signed-in mobile user.
3. SaaS resolves the merchant-scoped customer and provisioning state.
4. SaaS provides wallet credentials through `GET /wallet/credentials` or equivalent runtime credential API.
5. Mobile app uses those credentials locally.

### Phase 8. Mobile runtime after provisioning

After credentials are provisioned into the app:
- balance reads should go to NowNodes/Stellar
- send/transfer should be signed client-side
- receive is based on the provisioned wallet identity
- SaaS should remain a credential/provider and customer-management system, not the transaction executor

## Required logical states

The current schema has only a generic customer `status`.

The real flow needs clearer business states. At minimum:

- `REGISTERED`
  - mobile account exists
  - merchant customer exists
  - wallet not yet provisioned

- `PROVISIONED`
  - DApp has produced wallet access package
  - SaaS has imported wallet credentials

- `ACTIVE`
  - customer can fully use loyalty wallet in mobile app

- `SUSPENDED`
  - customer access blocked operationally

- `DELETED`
  - logically removed

Whether `PROVISIONED` and `ACTIVE` are separate can be finalized later, but `REGISTERED only` versus `wallet-ready` must be represented somewhere.

## Data model implications

## 1. `MerchantCustomer` is necessary but not sufficient

Current fields already cover:
- merchant scoping
- customer display info
- stable internal identity

Current fields do not directly cover:
- DApp export identifiers `refId1`, `refId2`
- points snapshot fields
- activation timestamp
- wallet provisioning state

## 2. Customer wallet access should be modeled explicitly

The current generic `Wallet` table is keyed by `userId`, but the signup flow currently does not create that wallet during registration.

The provisioning import flow suggests SaaS needs a stable record for:
- wallet public key
- encrypted secret or encrypted seed
- optional recovery phrase handling
- derivation path if applicable
- asset code / network
- provisioning source and importedAt timestamps

A dedicated model such as `MerchantCustomerWalletAccess` or an extension of the current wallet model should be considered.

Suggested logical fields:
- `merchantCustomerId`
- `walletId`
- `publicKey`
- `encryptedSecret`
- `encryptedRecoveryPhrase`
- `derivationPath`
- `assetCode`
- `network`
- `provisionedAt`
- `source` = `LOYALTY_DAPP_IMPORT`

## 3. Export/import projection should be stable

Even if normalized tables are used internally, the system should define a stable customer operational projection that can emit:

- `customerId`
- `name`
- `phone`
- `email`
- `refId1`
- `refId2`
- `status`
- `pointsBalance`
- `totalPointsEarned`
- `totalPointsRedeemed`
- `lastActivityAt`
- `createdAt`

This can be backed by:
- first-class columns
- derived values
- metadata JSON
- ledger/Stellar lookups

But the contract itself should be explicit.

## 4. Merchant UI customer list must include mobile signups

The design must assume that mobile signups are first-class merchant customers.

So:
- mobile signup inserts should surface in `GET /api/v1/merchant/customers`
- merchant CRUD should operate on the same merchant customer aggregate
- export should include these records

## API implications

The design should support these endpoints as a coherent set:

- `POST /api/v1/SignUp`
- `POST /api/v1/signin`
- `GET /wallet/credentials`
- `GET /api/v1/merchant/customers`
- `POST /api/v1/merchant/customers`
- `PATCH /api/v1/merchant/customers/:customerId`
- `DELETE /api/v1/merchant/customers/:customerId`
- `POST /api/v1/merchant/customers/export`
- `POST /api/v1/merchant/customers/credentials/import`

Recommended behavior:

- `GET /api/v1/merchant/customers`
  - returns both registered and activated customers
  - exposes operational status and wallet readiness

- `POST /api/v1/merchant/customers/export`
  - returns export file in the exact DApp-readable format

- `POST /api/v1/merchant/customers/credentials/import`
  - accepts the DApp activation output package
  - persists wallet access state securely
  - marks customers provisioned/active

- `GET /wallet/credentials`
  - only available for authenticated mobile users
  - returns the wallet credentials needed by the mobile app after activation

## Current gaps against the target flow

1. Merchant customer schema does not yet capture the full DApp round-trip contract.
2. No implemented merchant runtime customer list/export/import APIs yet.
3. Merchant UI Customers page is still frontend-only mock data.
4. No implemented `GET /wallet/credentials` endpoint yet.
5. No finalized secure persistence model for DApp-imported customer wallet access yet.

## Design rule going forward

Any customer data model or API design in this repo should be evaluated against this question:

Can it support the full round-trip?

1. mobile signup
2. Merchant UI visibility
3. export to DApp
4. DApp wallet provisioning
5. import back into SaaS
6. mobile wallet credential retrieval
7. direct NowNodes/Stellar mobile runtime

If not, the design is incomplete.

## Related repo files

- [MobileUserSignUpERD.md](d:/FTLP/Loyalty%20Apps/LoyaltyApp%20RefactorAPI%20only/MobileUserSignUpERD.md)
- [merchantRuntimeAPIspec.md](d:/FTLP/Loyalty%20Apps/LoyaltyApp%20RefactorAPI%20only/merchantRuntimeAPIspec.md)
- [Merchant SaaS API v1 29Mar26 (2).md](d:/FTLP/Loyalty%20Apps/LoyaltyApp%20RefactorAPI%20only/Merchant%20SaaS%20API%20v1%2029Mar26%20(2).md)
- [MerchantCustomersGTTs.md](d:/FTLP/Loyalty%20Apps/LoyaltyApp%20RefactorAPI%20only/MerchantCustomersGTTs.md)
- [tasks.md](d:/FTLP/Loyalty%20Apps/LoyaltyApp%20RefactorAPI%20only/tasks.md)
- [prisma/schema.prisma](d:/FTLP/Loyalty%20Apps/LoyaltyApp%20RefactorAPI%20only/prisma/schema.prisma)
