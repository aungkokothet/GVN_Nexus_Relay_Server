# Tasks April 6 26

This file tracks the work needed to make the full customer lifecycle work end to end:

1. mobile signup
2. merchant customer visibility
3. customer export from Merchant UI
4. LoyaltyDapp provisioning
5. DApp export back to merchant
6. import back into SaaS
7. mobile login with wallet-ready customer experience

## Current status summary

### Already implemented

- `POST /api/v1/SignUp`
- `POST /api/v1/signin`
- `GET /api/v1/wallet/credentials`
- mobile signup creates `MobileAppUser`
- mobile signup upserts `MerchantCustomer`
- merchant runtime customer CRUD routes:
  - `GET /api/v1/merchant/customers`
  - `POST /api/v1/merchant/customers`
  - `PATCH /api/v1/merchant/customers/:customerId`
  - `DELETE /api/v1/merchant/customers/:customerId`
- merchant customer export route:
  - `POST /api/v1/merchant/customers/export`
- merchant customer credential import route:
  - `POST /api/v1/merchant/customers/credentials/import`
- import/export batch history is now persisted via `MerchantCustomerBatch`
- Merchant frontend Customers page is wired to backend list/create/edit/delete
- Merchant frontend Customers page supports export and credential import actions
- Merchant frontend Customers page supports merchant-driven mobile password reset for linked mobile users
- Merchant frontend credential import accepts `.txt` and `.zip` DApp packages
- hidden Merchant admin page has mobile signup/login test cards
- hidden Merchant admin page has merchant runtime login test card
- hidden Merchant admin page has customer list/export/import test cards
- hidden Merchant admin page has wallet credential fetch test card

### Still incomplete or needs verification

- Flutter mobile app still has an older API shape overall, but the intended architecture is that mobile balance and transfer run directly against NowNodes/Stellar after provisioning. Backend scope is provisioning + credential delivery, not mobile balance/transfer execution.

## Notes added from code review on 2026-04-07

- Checked backend/server registration and confirmed all of these routes are mounted in code:
  - mobile auth
  - merchant runtime customers
  - merchant export/import
  - mobile wallet credentials
- Confirmed the data model now includes:
  - `MobileAppUser`
  - `Wallet`
  - `SensitiveData`
- Confirmed imported wallet secrets are encrypted before storage via `wallet-secret-crypto.ts` and persisted through `SensitiveData`.
- Confirmed mobile signup/login re-links the mobile user back into `MerchantCustomer`, so mobile-created users should appear in the merchant customer runtime list.
- Confirmed the Merchant frontend `Customers.tsx` is no longer mock-only. It now:
  - loads customers from backend
  - supports create/edit/delete
  - supports search
  - exports selected or all customers to CSV
  - imports DApp credential text files
  - accepts DApp zip packages and extracts `.txt` credential files in-browser before import
  - shows wallet/provisioning-related columns
- Confirmed hidden admin tooling currently supports:
  - mobile signup test
  - mobile login test
  - merchant runtime login test
  - customer list test
  - customer export test
  - DApp import test
  - wallet credential fetch test
- Important implementation note: the backend import route expects `files: [{ name, content }]` and parses text files with labels like `Customer ID`, `Public Key`, `Secret`, `Recovery Phrase`, `Derivation Path`, and `Asset Code`.
- Important implementation note: wallet records are currently linked one-to-one by `Wallet.userId = MerchantCustomer.internalUserId`, so the imported wallet is attached to the same merchant-scoped internal user identifier created during signup/linking.
- Important implementation note: `MerchantCustomer.status` in Prisma is still only:
  - `ACTIVE`
  - `SUSPENDED`
  - `DELETED`
- Important implementation note: richer customer lifecycle states such as `REGISTERED`, `PROVISIONED`, and `ACTIVE` currently live in `metadataJson`, not in the Prisma enum itself.
- Important implementation note: import now sets lifecycle to `PROVISIONED`, and the first successful `GET /api/v1/wallet/credentials` call promotes the customer record to `ACTIVE` with an updated `lastActivityAt` timestamp.
- Important implementation note: mobile wallet credential fetch uses two auth layers at once:
  - mobile bearer token
  - `x-merchant-api-key` header
- Important implementation note: merchant employees can now reset a linked mobile user's password through `POST /api/v1/merchant/customers/:customerId/reset-mobile-password`, which resolves the `mobileAppUserId` stored in `MerchantCustomer.metadataJson` and re-hashes the mobile password server-side.
- Important implementation note: hidden admin customer test cards authenticate through `/api/v1/merchant/auth/login` first, then use that merchant employee bearer token to exercise the runtime customer APIs.
- Important implementation note: the wallet credential runtime currently returns secret, recovery phrase, derivation path, Horizon URL, and NowNodes API key to the authenticated mobile user. That matches the current credential-provider approach, but it should be treated as an intentional security decision.
- Important implementation note: intended mobile runtime architecture is:
  - backend provisions wallet credentials
  - backend returns wallet credentials and network config
  - mobile app talks to NowNodes/Stellar directly for balance + transfer
- Important implementation note: the checked-in Flutter wallet models still expect older fields like `secretKey` and `ledgerId`, while the new backend wallet contract is exposed through `GET /api/v1/wallet/credentials` with a different response shape.
- Important implementation note: the checked-in Flutter app constants still point to the older hosted base URL and have an empty `merchantApiKey`, so the app likely needs configuration and API contract updates before it can exercise the new backend flow directly.
- Important implementation note: customer import/export runs are now persisted in `MerchantCustomerBatch`, including batch type, source, status, customer count, request payload summary, and result payload summary.
- Important implementation note: DApp zip-package support is currently handled in the Merchant frontend and hidden admin tools by extracting `.txt` files in-browser, then posting normalized `{ name, content }` records to the backend import route.
- Important implementation note: repeatable end-to-end verification now exists in `scripts/verify-customer-lifecycle.ts` and can be run with `npm run verify:lifecycle`.
- Important implementation note: export CSV shape is implemented as:

```csv
customerId,name,phone,email,refId1,refId2,status,pointsBalance,totalPointsEarned,totalPointsRedeemed,lastActivityAt,createdAt
```

- Verification completed on 2026-04-07:
  - backend `npm run build` passed
  - frontend `npm run typecheck` passed
  - after hidden admin customer test tools were added, backend `npm run build` passed again
  - after hidden admin customer test tools were added, frontend `npm run typecheck` passed again
  - after DApp zip-package upload support was added, backend `npm run build` passed again
  - after DApp zip-package upload support was added, frontend `npm run typecheck` passed again
  - after batch history + `PROVISIONED` -> `ACTIVE` lifecycle work was added, backend `npm run build` passed again
  - after batch history + `PROVISIONED` -> `ACTIVE` lifecycle work was added, frontend `npm run typecheck` passed again
  - `npx prisma db push` completed successfully after batch-history schema changes
  - `npm run verify:lifecycle` passed against the real database and API handlers
  - after merchant-driven mobile password reset was added, backend `npm run build` passed again
  - after merchant-driven mobile password reset was added, frontend `npm run typecheck` passed again
  - after merchant-driven mobile password reset was added, `npm run verify:lifecycle` passed again, including old-password rejection and new-password login success

## Core goal

Support this exact flow:

1. A customer registers from the mobile app.
2. Merchant sees that customer in Merchant UI Customers page.
3. Merchant exports selected customers to LoyaltyDapp.
4. LoyaltyDapp activates/provisions wallets and initial points.
5. LoyaltyDapp exports customer access package back out.
6. Merchant imports that package back into SaaS from Merchant UI.
7. Customer logs in to mobile app and sees a wallet-ready account with initial point balance.

## Work plan

## Phase 1. Backend customer runtime foundation

- [x] Implement `GET /api/v1/merchant/customers`
- [x] Implement `POST /api/v1/merchant/customers`
- [x] Implement `PATCH /api/v1/merchant/customers/:customerId`
- [x] Implement `DELETE /api/v1/merchant/customers/:customerId`
- [x] Return mobile-registered customers in the same list as merchant-created customers
- [x] Add search/filter support for customer listing
- [x] Define response shape for customer rows used by Merchant UI

### Done means

- Merchant runtime auth can fetch all merchant customers
- mobile signups show up in the returned customer list
- customer records can be created and updated from Merchant UI contract

## Phase 2. Merchant frontend customers page

- [x] Replace mock customer state in `MerchantFrontEnd/src/pages/Customers.tsx`
- [x] Load customers from `GET /api/v1/merchant/customers`
- [x] Implement create customer flow from UI
- [x] Implement edit customer flow from UI
- [x] Implement delete customer flow from UI
- [x] Show lifecycle/activation status in the page
- [x] Add refresh/error/loading states

### Done means

- A customer created by mobile signup is visible in Merchant UI Customers page
- Merchant can do CRUD actions against real backend data

## Phase 3. Customer export to LoyaltyDapp

- [x] Implement `POST /api/v1/merchant/customers/export`
- [x] Define exact export payload/file contract
- [x] Match the observed DApp-readable customer export format:

```csv
customerId,name,phone,email,refId1,refId2,status,pointsBalance,totalPointsEarned,totalPointsRedeemed,lastActivityAt,createdAt
```

- [x] Add export action in Merchant UI Customers page
- [x] Support selected customers export
- [x] Support exporting all customers if needed

### Done means

- Merchant can export a DApp-readable file directly from Merchant UI
- exported file contains mobile-registered customers too

## Phase 4. Customer provisioning import from LoyaltyDapp

- [x] Design persistence for imported customer wallet access
- [x] Add Prisma model for customer wallet access or equivalent
- [ ] Decide whether import batch/history tables are required for MVP
- [x] Implement `POST /api/v1/merchant/customers/credentials/import`
- [x] Accept DApp output package upload from Merchant UI
- [x] Parse per-customer credential files from the uploaded package
- [x] Match imported package back to merchant customers
- [x] Encrypt secrets before storage
- [x] Store public key, derivation path, asset code, and provisioned status
- [x] Update customer lifecycle state after successful import

### Observed DApp return package fields

- customer name
- customer id
- phone
- public key
- secret
- recovery phrase
- derivation path
- asset code

### Done means

- Merchant can upload DApp output package in Merchant UI
- backend links imported wallet credentials to the correct merchant customer
- customer becomes wallet-ready in SaaS

## Phase 5. Mobile wallet credential runtime

- [x] Implement `GET /wallet/credentials`
- [x] Authenticate mobile user session
- [x] Resolve merchant customer + linked wallet access
- [x] Return wallet credential payload needed by mobile app
- [x] Ensure response is only available when customer has been provisioned
- [x] Define expected mobile response contract

### Done means

- after DApp import, the mobile user can log in and retrieve wallet credentials

## Phase 6. Mobile runtime after provisioning

- [x] Confirm mobile runtime architecture:
  - mobile app talks to NowNodes/Stellar directly
  - SaaS acts as credential/provider layer
- [x] Ensure balance can be shown after wallet provisioning
- [ ] Ensure send/receive flow is compatible with provisioned credentials
  - backend should not own transfer execution
  - mobile should use provisioned credentials + NowNodes/Stellar directly
- [ ] Document how initial points balance becomes visible after activation

### Done means

- mobile user sees wallet-ready state after login
- initial balance can be surfaced through the intended NowNodes/Stellar flow

## Phase 7. Hidden admin and test tools

- [x] Add hidden mobile signup test card to admin page
- [x] Add hidden mobile login test card to admin page
- [x] Add hidden customer list test card in admin page
- [x] Add hidden customer export test card in admin page
- [x] Add hidden DApp import test card in admin page
- [x] Add hidden wallet credential fetch test card in admin page

### Done means

- full customer lifecycle can be tested from hidden admin tools before deployment

## Data model tasks

- [x] Decide whether `MerchantCustomer.status` should become a richer lifecycle field
- [x] Add support for:
  - `REGISTERED`
  - `PROVISIONED`
  - `ACTIVE`
  - `SUSPENDED`
  - `DELETED`
- [ ] Decide where these fields live:
  - `refId1`
  - `refId2`
  - `pointsBalance`
  - `totalPointsEarned`
  - `totalPointsRedeemed`
  - `lastActivityAt`
- [x] Decide whether import/export batch history is persisted or handled as operational logs only
- [x] Define how `Wallet` relates to imported customer wallet credentials
- [x] Define encryption/storage strategy for imported secret and recovery phrase

## API tasks

- [x] Finalize runtime customer list contract
- [x] Finalize export contract
- [x] Finalize DApp import contract
- [x] Finalize mobile `GET /wallet/credentials` contract
- [x] Ensure merchant runtime auth protects merchant customer operations
- [x] Ensure mobile auth protects wallet credential retrieval
- [x] Confirm backend is provisioning/credential-delivery layer for mobile wallet runtime

## Frontend tasks

- [x] Replace mock Customers page with real backend integration
- [x] Add export button and selection UX
- [x] Add import upload UI for DApp return package
- [x] Show customer wallet/provisioning state in the table
- [x] Show import/export results and validation errors clearly
- [x] Add Merchant UI action to reset a linked mobile customer's password

## Verification checklist

- [x] Mobile signup creates `MobileAppUser`
- [x] Mobile signup creates or updates `MerchantCustomer`
- [x] Merchant Customers page shows that customer
- [x] Merchant exports customer to DApp format
- [x] DApp package can be imported back successfully
- [x] Imported credentials are linked to the same customer
- [x] Mobile login still works
- [x] Mobile wallet credentials can be fetched after provisioning
- [x] Wallet-ready customer can see initial point balance through intended runtime path

## Related files

- [MobileUserSignUpERD.md](d:/FTLP/Loyalty%20Apps/LoyaltyApp%20RefactorAPI%20only/MobileUserSignUpERD.md)
- [CustomerProvisioningFlow.md](d:/FTLP/Loyalty%20Apps/LoyaltyApp%20RefactorAPI%20only/CustomerProvisioningFlow.md)
- [MerchantCustomersGTTs.md](d:/FTLP/Loyalty%20Apps/LoyaltyApp%20RefactorAPI%20only/MerchantCustomersGTTs.md)
- [tasks.md](d:/FTLP/Loyalty%20Apps/LoyaltyApp%20RefactorAPI%20only/tasks.md)



