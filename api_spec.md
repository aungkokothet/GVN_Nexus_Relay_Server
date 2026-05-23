# REST API Specification — MultiCal

## Base URL

```
https://drunkduck.kblab.co/api/v1
```

> Alternate dev base URL (commented out in code):
> `https://development.deeftiuvilqbv.amplifyapp.com/api/v1`

---

## Authentication

All endpoints (except `/signin` and `/SignUp`) require a Bearer token in the request header.

```
Authorization: Bearer <token>
Content-Type: application/json
```

---

## Standard Response Envelope

All responses are wrapped in this envelope:

```json
{
  "code": "string",
  "message": "string",
  "token": "string",
  "count": 0,
  "data": { ... }
}
```

- `data` is an object for single-item responses, or an array for list responses.
- `token` is populated on login.

---

## Endpoints

### 1. Authentication

---

#### POST `/signin`

Login with phone and password.

**Request Body:**
```json
{
  "phone": "string",
  "password": "string"
}
```

**Response `data`:** `null`
> Auth token is returned in the envelope `token` field.

---

#### POST `/SignUp`

Register a new user.

**Request Body:**
```json
{
  "firstName": "string",
  "lastName": "string",
  "email": "string",
  "phone": "string",
  "password": "string",
  "userType": "string"
}
```

**Response `data`:** `null`

---

#### POST `/Edit-Password-Reset-Status`

Request a password reset.

**Request Body:**
```json
{
  "phone": "string",
  "status": "string"
}
```

**Response `data`:** `string`

---

### 2. User / Profile

---

#### POST `/Get-One-User-By-Phone`

Get a user profile by phone number.

**Request Body:**
```json
{
  "phone": "string"
}
```

**Response `data`:**
```json
{
  "id": "string",
  "firstName": "string",
  "lastName": "string",
  "email": "string",
  "phone": "string",
  "userType": "string",
  "passwordResetRequest": "string",
  "updateInfoAccess": "string",
  "createdAt": "string",
  "userId": "string",
  "seller": {
    "id": "string",
    "rpBusinessName": "string",
    "position": "string",
    "landLine": "string",
    "mobile": "string",
    "userId": "string",
    "sellerCompany": {
      "id": "string",
      "businessName": "string",
      "businessEmail": "string",
      "businessPhone": "string",
      "businessUrl": "string",
      "businessDescription": "string",
      "addressLine1": "string",
      "addressLine2": "string",
      "country": "string",
      "township": "string",
      "stateDivision": "string",
      "zipCode": "string",
      "sellerId": "string"
    }
  }
}
```

---

#### POST `/Update-Basic-Info`

Update the current user's basic profile info.

**Request Body:**
```json
{
  "firstName": "string",
  "lastName": "string",
  "email": "string",
  "phone": "string"
}
```

**Response `data`:** `null`

---

### 3. Wallet

---

#### GET `/Get-My-Wallet`

Get the current user's wallet.

**Request Body:** none

**Response `data`:**
```json
{
  "id": "string",
  "wallet": {
    "Id": "string",
    "publicKey": "string",
    "secretKey": "string",
    "ledgerId": "string"
  }
}
```

---

#### POST `/Get-My-WalletBallence`

Get the current user's wallet balance.

**Request Body:** none

**Response `data`:**
```json
{
  "response": {
    "id": "string",
    "wallet": {
      "Id": "string",
      "publicKey": "string",
      "secretKey": "string",
      "ledgerId": "string"
    }
  },
  "balance": "string",
  "buying_liabilities": "string",
  "selling_liabilities": "string",
  "asset_type": "string"
}
```

---

#### POST `/Activate-My-Wallet`

Activate the current user's wallet.

**Request Body:** `{}` (empty)

**Response `data`:** `string`

---

#### POST `/Transfer-Amount`

Transfer an amount to another wallet.

**Request Body:**
```json
{
  "destinationId": "string",
  "amount": "string"
}
```

**Response `data`:**
```json
{
  "stellarResponse": {
    "memo": "string",
    "memo_bytes": "string",
    "id": "string",
    "paging_token": "string",
    "hash": "string",
    "created_at": "string",
    "source_account": "string",
    "source_account_sequence": "string",
    "fee_account": "string",
    "fee_charged": "string",
    "max_fee": "string",
    "envelope_xdr": "string",
    "result_xdr": "string",
    "result_meta_xdr": "string",
    "fee_meta_xdr": "string",
    "memo_type": "string",
    "signatures": ["string"],
    "valid_after": "string",
    "valid_before": "string",
    "preconditions": {
      "timebounds": {
        "min_time": "string",
        "max_time": "string"
      }
    }
  },
  "ledgerData": {
    "Id": "string",
    "walletId": "string",
    "userId": "string",
    "resultXDR": null,
    "action": "string",
    "description": "string",
    "createdDate": "string"
  }
}
```

---

### 4. Cards

---

#### POST `/Create-Batch-Order`

Create a new card batch/collection.

**Request Body:**
```json
{
  "collectionName": "string",
  "batchNumber": "string",
  "issuerBusinessName": "string",
  "batchDescription": "string",
  "noOfCards": "string",
  "cardGraphic": "string",
  "cardName": "string",
  "termsCondition": "string",
  "prefixId": "string",
  "issueDate": "string",
  "expireDate": "string",
  "price": "string",
  "currencyType": "string"
}
```

**Response `data`:** `null`

---

#### GET `/Get-Card-Collection-List-By-UserId`

Get card order history for a user.

**Query Parameters:**

| Parameter | Type   | Required |
|-----------|--------|----------|
| userId    | string | yes      |

**Response `data`:** array of `CardOrderHistoryResponse` (see [Shared Models](#shared-models))

---

#### GET `/Get-Shop-Card-Lists`

Get all cards available in the shop.

**Request Body:** none

**Response `data`:** array of `CardOrderHistoryResponse`

---

#### GET `/Get-Card-Variant-List-By-UserId`

Get the list of cards owned by a user.

**Query Parameters:**

| Parameter | Type   | Required |
|-----------|--------|----------|
| userId    | string | yes      |

**Response `data`:** array of `CardOrderHistoryResponse`

---

#### GET `/Get-Card-Instock-Of-Card-Collection`

Get the in-stock count for a card collection.

**Query Parameters:**

| Parameter | Type   | Required |
|-----------|--------|----------|
| cardId    | string | yes      |

**Response `data`:**
```json
{
  "count": 0
}
```

---

#### POST `/Send-Card`

Send a card to another user by their wallet public key.

**Request Body:**
```json
{
  "targetDestinationPublicKey": "string",
  "cardId": "string"
}
```

**Response `data`:** `string`

---

### 5. Catalog / Products

---

#### GET `/Get-Product-List`

Get all available products.

**Request Body:** none

**Response `data`:** array of:
```json
{
  "id": "string",
  "meta": "string",
  "image": "string",
  "price": 0,
  "description": "string"
}
```

---

#### POST `/Create-Order`

Place a product order.

**Request Body:**
```json
{
  "address": "string",
  "billingPhoneNumber": "string",
  "catalogOrderItem": [
    {
      "productId": "string",
      "quantity": 0
    }
  ]
}
```

**Response `data`:** `null`

---

### 6. Orders

---

#### GET `/Get-Order-List`

Get all orders for the current user.

**Request Body:** none

**Response `data`:** array of:
```json
{
  "Id": "string",
  "userId": "string",
  "address": "string",
  "status": "string",
  "billingPhoneNumber": "string",
  "createdDate": "string"
}
```

---

#### GET `/Get-an-order`

Get full details of a specific order.

**Query Parameters:**

| Parameter | Type   | Required |
|-----------|--------|----------|
| orderId   | string | yes      |

**Response `data`:**
```json
{
  "Id": "string",
  "userId": "string",
  "status": "string",
  "address": "string",
  "billingPhoneNumber": "string",
  "createdDate": "string",
  "catalogOrderItems": [
    {
      "Id": "string",
      "orderId": "string",
      "productId": "string",
      "status": "string",
      "quantity": 0,
      "product": {
        "id": "string",
        "userId": "string",
        "createdDate": "string",
        "updatedDate": "string",
        "quantity": "string",
        "description": "string",
        "image": "string",
        "price": 0,
        "meta": "string"
      }
    }
  ]
}
```

---

## Shared Models

### CardOrderHistoryResponse

Used by: `Get-Card-Collection-List-By-UserId`, `Get-Shop-Card-Lists`, `Get-Card-Variant-List-By-UserId`

```json
{
  "Id": "string",
  "collectionName": "string",
  "batchNumber": "string",
  "issuerBusinessName": "string",
  "batchDescription": "string",
  "noOfCards": "string",
  "cardGraphic": "string",
  "cardName": "string",
  "termsCondition": "string",
  "prefixId": "string",
  "issueDate": "string",
  "expireDate": "string",
  "price": "string",
  "currencyType": "string",
  "orderStatus": "string",
  "sellerId": "string",
  "cardNumber": "string",
  "card": {
    "Id": "string",
    "collectionName": "string",
    "batchNumber": "string",
    "issuerBusinessName": "string",
    "batchDescription": "string",
    "noOfCards": "string",
    "cardGraphic": "string",
    "cardName": "string",
    "termsCondition": "string",
    "prefixId": "string",
    "issueDate": "string",
    "expireDate": "string",
    "price": "string",
    "currencyType": "string",
    "orderStatus": "string",
    "sellerId": "string"
  }
}
```

---

## Notes

- `BannerListResponse` model exists in the codebase but has no wired-up repository or endpoint — a banner feature appears planned but not yet implemented.
- `SampleRepository` uses a placeholder `"url"` — it is a scaffold only, not a real endpoint.
- The `token` field in the response envelope carries the auth token on login, not a standard HTTP response header.
- All authenticated requests attach the stored token via `Authorization: Bearer <token>` header, refreshed on each request from local storage.
