# Mobile User Signup And Provisioning ERD

This document separates the design into:

1. current state ERD
2. target state ERD

That way we can review:
- what already exists in code/schema
- what still needs to be modeled for the full Merchant UI -> LoyaltyDapp -> SaaS -> mobile runtime flow

## Current State ERD

This reflects the current schema and current signup behavior already present in the repo.

```mermaid
erDiagram
    MERCHANT ||--o{ MERCHANT_CUSTOMER : owns
    MOBILE_APP_USER ||..o{ MERCHANT_CUSTOMER : "linked in app logic"

    MERCHANT {
        string id PK
        string name
        string apiKey UK
        string assetCode UK
        string network
        string status
        string notes
        string configJson
        datetime createdAt
        datetime updatedAt
    }

    MOBILE_APP_USER {
        string id PK
        string firstName
        string lastName
        string email
        string phone UK
        string passwordHash
        string userType
        datetime createdAt
        datetime updatedAt
    }

    MERCHANT_CUSTOMER {
        string id PK
        string merchantId FK
        string externalCustomerId
        string internalUserId UK
        string displayName
        string phoneNumber
        string email
        string status
        string metadataJson
        datetime createdAt
        datetime updatedAt
    }
```

### Current behavior

1. Mobile app calls `POST /api/v1/SignUp` with merchant API key.
2. Backend authenticates the merchant.
3. Backend creates `MobileAppUser`.
4. Backend upserts `MerchantCustomer`.

Current linkage:
- `MerchantCustomer.externalCustomerId = MobileAppUser.id`
- `MerchantCustomer.internalUserId = {merchantId}:{mobileUser.id}`

Important note:
- `MobileAppUser -> MerchantCustomer` is currently an application-level relationship, not a Prisma/DB foreign key.

## Target State ERD

This reflects the full business flow we need to support:

1. mobile signup
2. merchant customer visibility in Merchant UI
3. export from Merchant UI to LoyaltyDapp
4. wallet provisioning in LoyaltyDapp
5. export back from LoyaltyDapp
6. import back into SaaS through Merchant UI
7. mobile signin
8. wallet credential retrieval
9. direct NowNodes/Stellar runtime in mobile app

```mermaid
erDiagram
    MERCHANT ||--o{ MERCHANT_CUSTOMER : owns
    MOBILE_APP_USER ||..o{ MERCHANT_CUSTOMER : "linked in app logic"
    MERCHANT_CUSTOMER ||--o| CUSTOMER_WALLET_ACCESS : has
    CUSTOMER_WALLET_ACCESS ||--|| WALLET : represents
    MERCHANT ||--o{ CUSTOMER_EXPORT_BATCH : creates
    CUSTOMER_EXPORT_BATCH ||--o{ CUSTOMER_EXPORT_ITEM : contains
    MERCHANT_CUSTOMER ||--o{ CUSTOMER_EXPORT_ITEM : exported_as
    MERCHANT ||--o{ CUSTOMER_PROVISIONING_IMPORT_BATCH : uploads
    CUSTOMER_PROVISIONING_IMPORT_BATCH ||--o{ CUSTOMER_PROVISIONING_IMPORT_ITEM : contains
    MERCHANT_CUSTOMER ||--o{ CUSTOMER_PROVISIONING_IMPORT_ITEM : provisioned_for
    CUSTOMER_PROVISIONING_IMPORT_ITEM ||--o| CUSTOMER_WALLET_ACCESS : imports_to

    MERCHANT {
        string id PK
        string name
        string apiKey UK
        string assetCode UK
        string network
        string status
        string notes
        string configJson
        datetime createdAt
        datetime updatedAt
    }

    MOBILE_APP_USER {
        string id PK
        string firstName
        string lastName
        string email
        string phone UK
        string passwordHash
        string userType
        datetime createdAt
        datetime updatedAt
    }

    MERCHANT_CUSTOMER {
        string id PK
        string merchantId FK
        string externalCustomerId
        string internalUserId UK
        string displayName
        string phoneNumber
        string email
        string lifecycleState
        string metadataJson
        string refId1
        string refId2
        decimal pointsBalance
        decimal totalPointsEarned
        decimal totalPointsRedeemed
        datetime lastActivityAt
        datetime createdAt
        datetime updatedAt
    }

    WALLET {
        string id PK
        string userId UK
        string publicKey
        string status
        string network
        string walletType
        datetime lastUsedAt
        string suspendedReason
        string metadata
        datetime createdAt
        datetime updatedAt
    }

    CUSTOMER_WALLET_ACCESS {
        string id PK
        string merchantCustomerId FK
        string walletId FK
        string publicKey
        string encryptedSecret
        string encryptedRecoveryPhrase
        string derivationPath
        string assetCode
        string network
        string source
        string status
        datetime provisionedAt
        datetime importedAt
    }

    CUSTOMER_EXPORT_BATCH {
        string id PK
        string merchantId FK
        string exportedByEmployeeId
        string formatVersion
        datetime exportedAt
    }

    CUSTOMER_EXPORT_ITEM {
        string id PK
        string batchId FK
        string merchantCustomerId FK
        string customerId
        string name
        string phone
        string email
        string refId1
        string refId2
        string status
        decimal pointsBalance
        decimal totalPointsEarned
        decimal totalPointsRedeemed
        datetime lastActivityAt
        datetime createdAt
    }

    CUSTOMER_PROVISIONING_IMPORT_BATCH {
        string id PK
        string merchantId FK
        string importedByEmployeeId
        string sourceFileName
        string formatVersion
        datetime importedAt
    }

    CUSTOMER_PROVISIONING_IMPORT_ITEM {
        string id PK
        string batchId FK
        string merchantCustomerId FK
        string customerId
        string customerName
        string phone
        string publicKey
        string encryptedSecret
        string encryptedRecoveryPhrase
        string derivationPath
        string assetCode
        datetime importedAt
    }
```

## Why The Target State Adds More

The full operational process needs more than signup data.

It needs to support:
- Merchant UI customer list
- merchant CRUD
- DApp export format
- DApp provisioning result import
- wallet credential delivery to mobile app
- direct mobile runtime against NowNodes/Stellar

### Export contract that must be supported

Observed customer export format:

```csv
customerId,name,phone,email,refId1,refId2,status,pointsBalance,totalPointsEarned,totalPointsRedeemed,lastActivityAt,createdAt
```

### DApp return package that must be supported

Observed fields in the DApp output package:
- customer name
- customer id
- phone
- public key
- secret
- recovery phrase
- derivation path
- asset code

## Review Notes

### Current state is real

Already implemented in code/schema:
- `Merchant`
- `MobileAppUser`
- `MerchantCustomer`
- mobile signup route
- mobile signin route
- merchant customer linking during signup

### Target state is the direction we should design toward

Not fully modeled or implemented yet:
- customer export/import batches
- explicit wallet access import model
- merchant customer list/export/import runtime APIs
- `GET /wallet/credentials`
- merchant UI customers page backed by real data

## Related Files

- [CustomerProvisioningFlow.md](d:/FTLP/Loyalty%20Apps/LoyaltyApp%20RefactorAPI%20only/CustomerProvisioningFlow.md)
- [prisma/schema.prisma](d:/FTLP/Loyalty%20Apps/LoyaltyApp%20RefactorAPI%20only/prisma/schema.prisma)
- [src/interfaces/http/rest/public/mobile/auth-route.ts](d:/FTLP/Loyalty%20Apps/LoyaltyApp%20RefactorAPI%20only/src/interfaces/http/rest/public/mobile/auth-route.ts)
- [src/application/mobile-user/register-mobile-app-user.ts](d:/FTLP/Loyalty%20Apps/LoyaltyApp%20RefactorAPI%20only/src/application/mobile-user/register-mobile-app-user.ts)
- [src/application/mobile-user/link-mobile-user-to-merchant-customer.ts](d:/FTLP/Loyalty%20Apps/LoyaltyApp%20RefactorAPI%20only/src/application/mobile-user/link-mobile-user-to-merchant-customer.ts)
- [src/infrastructure/persistence/prisma/merchant-customer-prisma-repository.ts](d:/FTLP/Loyalty%20Apps/LoyaltyApp%20RefactorAPI%20only/src/infrastructure/persistence/prisma/merchant-customer-prisma-repository.ts)
