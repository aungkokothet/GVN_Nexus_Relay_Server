# **Merchant SaaS API**

## **Final Headless API Specification**

---

## **1\. Overview**

This document defines the final API specification for the Merchant SaaS system.

The system follows a **headless SaaS architecture** where:

* The SaaS API provides **data, credentials, and management**  
* The **mobile client executes blockchain transactions**  
* The **DApp handles wallet creation and setup**  
* The backend **never executes transactions or uses private keys**

---

## **2\. Base URLs**

**Internal APIs (Admin Control Plane):**

/internal/\*

**Runtime APIs (Public SaaS):**

/api/v1/\*

---

## **3\. Authentication**

### **Internal APIs**

Authorization: Bearer \<ADMIN\_PASSWORD\>

### **Merchant APIs**

x-api-key: \<merchant\_api\_key\>

### **Mobile APIs**

Authorization: Bearer \<jwt\_token\>

---

## **4\. Internal Control Plane APIs**

### **Merchant Management**

POST   /internal/merchant/onboard-config  
GET    /internal/merchant  
GET    /internal/merchant/:merchantId  
PATCH  /internal/merchant/:merchantId  
POST   /internal/merchant/:merchantId/regenerate-api-key

---

### **Employee Management**

GET    /internal/merchant/:merchantId/employees  
POST   /internal/merchant/:merchantId/employees  
GET    /internal/merchant/:merchantId/employees/:employeeId  
PATCH  /internal/merchant/:merchantId/employees/:employeeId  
POST   /internal/merchant/:merchantId/employees/:employeeId/suspend  
POST   /internal/merchant/:merchantId/employees/:employeeId/activate  
DELETE /internal/merchant/:merchantId/employees/:employeeId

---

### **Credential Management**

POST /internal/merchant/:merchantId/employees/:employeeId/reset-password  
POST /internal/merchant/:merchantId/employees/:employeeId/regenerate-credentials

---

## **5\. Mobile Authentication**

POST /mobile/auth

---

## **6\. Customer APIs**

POST /SignUp  
POST /signin  
POST /Update-Basic-Info  
GET  /profile

---

## **7\. Wallet APIs**

GET /wallet/credentials

**Behavior:**

* Replaces `Get-My-Wallet`  
* Acts as a **credential provider only**  
* No transaction execution

---

## **8\. Card APIs**

POST /Create-Batch-Order  
GET  /Get-Shop-Card-Lists  
GET  /Get-Card-Variant-List-By-UserId  
POST /Send-Card  
POST /cards/export

---

## **9\. Product Catalog APIs**

GET  /Get-Product-List  
POST /Create-Product  
PUT  /update-Product  
GET  /Get-Seller-Product-List  
GET  /Get-Product-By-Id

---

## **10\. Order APIs**

POST /Create-Order  
GET  /Get-Order-List  
GET  /Get-an-order  
GET  /Get-OrderItem-List  
GET  /Get-an-OrderItem  
PUT  /Update-OrderItem-status

---

## **11\. Customer Management (Headless Additions)**

GET  /api/v1/customers  
POST /api/v1/customers/export  
POST /api/v1/customers/credentials/import

---

## **12\. Card Execution (Headless Additions)**

POST /api/v1/cards/export

---

## **13\. Balance API**

GET /balance

**Note:**

* Backend does not calculate balances  
* Mobile queries Stellar directly

---

## **14\. Settings API**

GET /settings

---

## **15\. Removed APIs**

The following APIs are explicitly removed:

* Activate-My-Wallet  
* Transfer-Amount  
* Check-Wallet-Exist  
* All Cart APIs  
* All backend transaction execution endpoints

---

## **16\. System Mode**

CLIENT\_EXECUTION

**Responsibilities:**

* Mobile → wallet executor  
* DApp → wallet creator  
* SaaS → credential provider only  
* Stellar → transaction ledger

---

## **17\. State Model**

### **Customer**

NOT\_ACTIVATED → ACTIVE → BLOCKED

### **Wallet**

NOT\_ACTIVATED → ACTIVE

---

## **18\. Security**

* All private keys are **encrypted (AES-256)**  
* SaaS **never uses private keys**  
* JWT authentication for mobile clients  
* API key authentication for merchants  
* Admin password for internal APIs

---

## **19\. Final Notes**

* This specification strictly follows the **Excel as the single source of truth**  
* Internal APIs are added without altering runtime behavior  
* No additional endpoints or abstractions are introduced  
* The system remains fully **headless and non-custodial**

---

**END OF SPEC**

