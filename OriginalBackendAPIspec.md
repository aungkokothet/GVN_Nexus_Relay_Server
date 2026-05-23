# Requirements Document

## Introduction

This document specifies the REST API surface of the Drunk Duck application — a loyalty/marketplace platform consumed by a mobile app. The APIs cover authentication, user management, digital wallet operations (Stellar blockchain), loyalty card lifecycle, product catalog, order management, and shopping cart. All endpoints are exposed under `/api/v1` and secured with JWT bearer tokens unless explicitly marked public.

## Glossary

- **System**: The Drunk Duck REST API server built on Next.js / tRPC-OpenAPI.
- **User**: A registered account with `userType` of `Member`, `Business`, or `Ops`.
- **Member**: A regular end-user who can buy cards and products.
- **Business**: A seller/issuer who creates card collections and lists products.
- **Ops**: An administrator; Ops users are blocked from mobile login.
- **JWT**: JSON Web Token issued on sign-in, required as `Authorization: Bearer <token>` for protected endpoints.
- **Wallet**: A Stellar blockchain key-pair associated with a User.
- **Card Collection**: A batch of loyalty cards created by a Business user (`Card` model).
- **Card Variant**: An individual card instance within a Card Collection (`CardVariant` model).
- **Product**: A catalog item listed by a Business user for sale.
- **Cart**: A per-user shopping basket containing CartItems.
- **Catalog Order**: A purchase order for Products placed by a Member.
- **Catalog Order Item**: A line item within a Catalog Order.
- **Card Batch Order**: An internal order created when a Business submits a Card Collection for approval.
- **Stellar**: The public blockchain network used for wallet and token transfers.
- **Base URL**: `{BASE_URL}/api/v1`

---

## Requirements

### Requirement 1 — Authentication

**User Story:** As a mobile app user, I want to register and sign in, so that I can access protected features of the platform.

#### Acceptance Criteria

1. WHEN a client sends a POST to `/SignUp` with `firstName`, `lastName`, `password`, `email`, `phone`, and `userType`, THE System SHALL create a new User record and return the submitted registration fields.
2. WHEN a client sends a POST to `/SignUp` with a `phone` that is already registered, THE System SHALL return an error message indicating the phone number is already registered.
3. WHEN a client sends a POST to `/SignUp` with an `email` that is already registered, THE System SHALL return an error message indicating the email is already registered.
4. WHEN a client sends a POST to `/SignUp` with an invalid email format, THE System SHALL return an error message indicating invalid email format.
5. WHEN a client sends a POST to `/signin` with a valid `phone` and matching `password`, THE System SHALL return a signed JWT token and a success message.
6. WHEN a client sends a POST to `/signin` with a `phone` that does not exist, THE System SHALL return a message indicating the user was not found and an empty token.
7. WHEN a client sends a POST to `/signin` with an incorrect `password`, THE System SHALL return a message indicating incorrect password and an empty token.
8. WHEN a client sends a POST to `/signin` and the matching User has `userType` equal to `Ops`, THE System SHALL return a message blocking admin access on mobile and an empty token.

---

### Requirement 2 — User Management

**User Story:** As an authenticated user or operator, I want to query and update user records, so that I can manage account information.

#### Acceptance Criteria

1. WHEN an authenticated client sends a GET to `/Get-User-List`, THE System SHALL return a list of all Users whose `userType` is not `Ops`, excluding password fields.
2. WHEN an authenticated client sends a POST to `/Get-User-Count` with an optional `phone` filter, THE System SHALL return the count of matching non-Ops Users.
3. WHEN an authenticated client sends a POST to `/Get-User-Count-By-Created-Time` with `startDate`, `endDate`, optional `phone`, and optional `userType`, THE System SHALL return the count of matching non-Ops Users created within the date range.
4. WHEN an authenticated client sends a POST to `/Get-User-List-By-Phone` with a `phone` substring, THE System SHALL return a list of non-Ops Users whose phone contains that substring.
5. WHEN an authenticated client sends a POST to `/Get-User-List-With-Pagination` with `startDate`, `endDate`, `take_size`, `skip_size`, optional `phone`, and optional `userType`, THE System SHALL return a paginated list of matching non-Ops Users including nested seller and company address.
6. WHEN an authenticated client sends a POST to `/Get-One-User-By-Id` with a User `id`, THE System SHALL return the matching User record including nested seller and company information.
7. WHEN an authenticated client sends a POST to `/Get-One-User-By-Phone` with a `phone`, THE System SHALL return the matching User record including nested seller and company information, or `null` if not found.
8. WHEN a client sends a POST to `/Edit-Password-Reset-Status` with a `phone` and `status` value of `Yes` or `No`, THE System SHALL update the `passwordResetRequest` field for the matching User and return a success message.
9. WHEN an authenticated client sends a POST to `/get-last-record`, THE System SHALL return the `userId` field of the most recently created User.
10. WHEN an authenticated client sends a POST to `/Get-User-List-For-Export` with `startDate`, `endDate`, optional `phone`, and optional `userType`, THE System SHALL return a full list of matching non-Ops Users with seller address for export.
11. WHEN an authenticated client sends a POST to `/Update-Basic-Info` with `firstName`, `lastName`, `phone`, and `email`, THE System SHALL update the authenticated User's basic profile fields and return the updated values.
12. IF an authenticated client sends a POST to `/Update-Basic-Info` with a `phone` already registered to another User, THEN THE System SHALL return an error indicating the phone number is already registered.

---

### Requirement 3 — Wallet

**User Story:** As a Member, I want to manage my Stellar wallet, so that I can hold and transfer digital tokens.

#### Acceptance Criteria

1. WHEN an authenticated client sends a GET to `/Get-My-Wallet`, THE System SHALL return the authenticated User's wallet `Id`, `publicKey`, and `ledgerId`.
2. WHEN an authenticated client sends a POST to `/Activate-My-Wallet` and no Wallet exists for the User, THE System SHALL create a new Wallet record and return the wallet data.
3. WHEN an authenticated client sends a POST to `/Activate-My-Wallet` and a Wallet already exists for the User, THE System SHALL return a message indicating wallet keys are already created without creating a duplicate.
4. WHEN an authenticated client sends a POST to `/Get-My-WalletBallence`, THE System SHALL query the Stellar network for the User's wallet balance and return the balance details.
5. WHEN an authenticated client sends a POST to `/Transfer-Amount` with a `destinationId` (Stellar public key) and `amount`, THE System SHALL execute a Stellar token transfer and return the Stellar transaction response alongside a Ledger record.
6. WHEN an authenticated client sends a POST to `/Check-Wallet-Exist` with a `publicKey`, THE System SHALL return a boolean `isExist` indicating whether a Wallet with that public key exists in the System.

---

### Requirement 4 — Card Collections (Loyalty Cards)

**User Story:** As a Business user or Member, I want to create, browse, and transfer loyalty card collections, so that I can issue and receive loyalty cards.

#### Acceptance Criteria

1. WHEN an authenticated client sends a POST to `/Create-Batch-Order` with card collection fields including a base64-encoded `cardGraphic`, THE System SHALL upload the image to S3, create a Card record with `orderStatus` of `pending`, and return the submitted input.
2. WHEN an authenticated client sends a POST to `/Create-Batch-Order` with an invalid base64 image in `cardGraphic`, THE System SHALL return an error indicating invalid card graphic format.
3. WHEN an authenticated client sends a POST to `/Send-Card` with a `targetDestinationPublicKey` and `cardId`, THE System SHALL assign the next available CardVariant to the receiver's Buyer record and return a success message.
4. IF an authenticated client sends a POST to `/Send-Card` and no CardVariant is available for the given `cardId`, THEN THE System SHALL return an error indicating the card is out of stock.
5. WHEN an authenticated client sends a GET to `/Get-CardVariant-Info-By-Id` with a `cardVariantId`, THE System SHALL return the CardVariant details including the parent Card record.
6. WHEN an authenticated client sends a GET to `/Get-Card-Collection-Info-By-Id` with a `cardId`, THE System SHALL return the Card Collection record.
7. WHEN an authenticated client sends a GET to `/Get-Shop-Card-Lists`, THE System SHALL return all Card Collections with `orderStatus` of `approved`, ordered by creation date descending.
8. WHEN an authenticated client sends a GET to `/Get-Card-Collection-List-By-UserId` with a `userId`, THE System SHALL return all Card Collections belonging to that User's seller profile, ordered by creation date descending.
9. WHEN an authenticated client sends a GET to `/Get-Card-Variant-List-By-UserId` with a `userId`, THE System SHALL return all CardVariants owned by that User's buyer profile, ordered by creation date descending.
10. WHEN an authenticated client sends a GET to `/Get-Card-Instock-Of-Card-Collection` with a `cardId`, THE System SHALL return the count of CardVariants in that collection that have no assigned buyer.
11. WHEN an authenticated client sends a GET to `/Get-Business-Profile-Info` with a `cardVariantId`, THE System SHALL return the `firstName`, `lastName`, `email`, and `phone` of the Business user who owns the card collection.
12. WHEN an authenticated client sends a GET to `/Get-Card-Batch-Order-List-Of-BusinessUser` with a `userId`, THE System SHALL return the list of Card Batch Orders for that seller, ordered by creation date descending.

---

### Requirement 5 — Product Catalog

**User Story:** As a Business user or Member, I want to create and browse products, so that I can list items for sale and discover available products.

#### Acceptance Criteria

1. WHEN an authenticated client sends a POST to `/Create-Product` with `quantity`, `image`, `price`, `meta`, and `description`, THE System SHALL create a new Product record owned by the authenticated User and return a success message.
2. WHEN an authenticated client sends a PUT to `/update-Product` with a Product `id` and updated fields, THE System SHALL update the matching Product record and return a success message.
3. WHEN an authenticated client sends a GET to `/Get-Product-List`, THE System SHALL return a list of all Products across all sellers.
4. WHEN an authenticated client sends a GET to `/Get-Seller-Product-List`, THE System SHALL return a list of Products owned by the authenticated User.
5. WHEN an authenticated client sends a GET to `/Get-Product-By-Id` with a Product `id`, THE System SHALL return the full detail of the matching Product.

---

### Requirement 6 — Catalog Orders

**User Story:** As a Member or Business user, I want to place and track product orders, so that I can purchase products and manage fulfillment.

#### Acceptance Criteria

1. WHEN an authenticated client sends a POST to `/Create-Order` with `address`, `billingPhoneNumber`, and a list of `catalogOrderItem` entries each containing `productId` and `quantity`, THE System SHALL create a Catalog Order with status `Processing` and return a success message.
2. WHEN an authenticated client sends a GET to `/Get-Order-List` with an optional `sortByDate` parameter, THE System SHALL return all Catalog Orders belonging to the authenticated User.
3. WHEN an authenticated client sends a GET to `/Get-an-order` with an `orderId`, THE System SHALL return the full detail of the matching Catalog Order.
4. WHEN an authenticated client sends a GET to `/Get-OrderItem-List` with an optional `sortByDate` parameter, THE System SHALL return all Catalog Order Items associated with the authenticated User's seller products.
5. WHEN an authenticated client sends a GET to `/Get-an-OrderItem` with an Order Item `id`, THE System SHALL return the Order Item detail including billing and user information.
6. WHEN an authenticated client sends a PUT to `/Update-OrderItem-status` with `catalogOrderItemId`, `status`, and `remark`, THE System SHALL update the status and remark of the matching Order Item and return the updated values.

---

### Requirement 7 — Shopping Cart

**User Story:** As a Member, I want to manage a shopping cart, so that I can collect products before placing an order.

#### Acceptance Criteria

1. WHEN an authenticated client sends a GET to `/Get-Cart`, THE System SHALL return the authenticated User's Cart including all CartItems with their associated Product details.
2. WHEN an authenticated client sends a PUT to `/Add-One-Item-To-Cart` with a `productId`, THE System SHALL add the product to the User's Cart, incrementing quantity by 1 if the item already exists, and return a success message.
3. WHEN an authenticated client sends a PUT to `/Add-One-Item-To-Cart` and the User has no existing Cart, THE System SHALL create a new Cart for the User and add the item.
4. WHEN an authenticated client sends a DELETE to `/Remove-a-CartItem` with a `productId`, THE System SHALL decrement the CartItem quantity by 1, or remove the CartItem entirely if the quantity reaches zero.
5. WHEN an authenticated client sends a DELETE to `/Delete-Cart` with a `cartId`, THE System SHALL delete the entire Cart and all associated CartItems.

---

### Requirement 8 — Security and Authorization

**User Story:** As a platform operator, I want all sensitive endpoints to require valid authentication, so that unauthorized clients cannot access or modify data.

#### Acceptance Criteria

1. WHILE a request to any protected endpoint is made without a valid JWT in the `Authorization: Bearer` header, THE System SHALL return an `UNAUTHORIZED` error response.
2. WHEN a valid JWT is present in the `Authorization: Bearer` header, THE System SHALL resolve the authenticated User from the token payload and make the User available to the request context.
3. WHEN a JWT references a User `id` that no longer exists in the database, THE System SHALL treat the request as unauthenticated and return an `UNAUTHORIZED` error.
