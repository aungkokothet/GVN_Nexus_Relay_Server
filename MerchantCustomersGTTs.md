Good. No drift. No extra layers.
Here are your **final GTTs** — clean, strict, and usable.

This is exactly what a journey map should be:
👉 **steps users take to achieve a goal using your system** ([SitePoint][1])

---

# 🧠 1. MERCHANT ONBOARDING GTT (END MERCHANT)

## 🎯 GOAL 1 — Start loyalty system

### Tasks

* Receive mobile app + merchant UI
* Log into merchant UI
* Verify system is working

### Tools

* Merchant UI (SaaS)
* Mobile App

---

## 🎯 GOAL 2 — Bring customers into system

### Tasks

* Ask customers to download app
* Customers register
* View customers in dashboard

### Tools

* Mobile App (`/SignUp`)
* Merchant UI (Customers Page)

---

## 🎯 GOAL 3 — Prepare customers for activation

### Tasks

* Select customers
* Export customer list
* Send/export file for provisioning

### Tools

* Merchant UI (`/dapp/export`)

---

## 🎯 GOAL 4 — Activate customers

### Tasks

* Import activation file
* Verify customers become ACTIVE

### Tools

* Merchant UI (`/dapp/import`)

---

## 🎯 GOAL 5 — Distribute loyalty points

### Tasks

* Select customers
* Enter points
* Execute distribution

### Tools

* Merchant Dapp
* NowNodes → Stellar

---

## 🎯 GOAL 6 — Run loyalty daily

### Tasks

* Monitor customers
* Distribute points
* Manage activity

### Tools

* Merchant UI
* Merchant Dapp

---

# 🧠 2. CUSTOMER ONBOARDING GTT (END USER)

## 🎯 GOAL 1 — Join loyalty program

### Tasks

* Download mobile app
* Register account

### Tools

* Mobile App (`/SignUp`)

---

## 🎯 GOAL 2 — Get activated

### Tasks

* Wait for activation
* Reopen app

### Tools

* SaaS (`/wallet/credentials`)
* Backend provisioning (hidden)

---

## 🎯 GOAL 3 — View loyalty balance

### Tasks

* Open app
* Check points

### Tools

* Mobile App
* NowNodes → Stellar

---

## 🎯 GOAL 4 — Receive points

### Tasks

* Receive points
* Refresh app

### Tools

* Mobile App
* Stellar

---

## 🎯 GOAL 5 — Transfer points

### Tasks

* Select recipient
* Enter amount
* Confirm

### Tools

* Mobile App (sign transaction)
* NowNodes → Stellar

---

## 🎯 GOAL 6 — Use loyalty

### Tasks

* Redeem / send / hold

### Tools

* Mobile App
* Merchant (off-chain)

---

# 🧠 3. IT / DEV ONBOARDING GTT

## 🎯 GOAL 1 — Configure loyalty system

### Tasks

* Create asset
* Set issuer + distributor
* Generate config file

### Tools

* Merchant Dapp (Advanced Mode)
* Stellar
* NowNodes

---

## 🎯 GOAL 2 — Provision SaaS

### Tasks

* Call onboarding API
* Import config
* Generate API key

### Tools

* `/internal/merchant/onboard-config`
* SaaS

---

## 🎯 GOAL 3 — Connect apps

### Tasks

* Insert API key into mobile app
* Insert API key into merchant UI

### Tools

* Mobile App config
* Merchant UI config

---

## 🎯 GOAL 4 — Enable customer registration

### Tasks

* Test `/SignUp`
* Verify customer appears

### Tools

* Mobile App
* Merchant UI

---

## 🎯 GOAL 5 — Provision wallets

### Tasks

* Export customers
* Import into Dapp
* Execute:

  * wallet creation
  * funding
  * trustline
* Export results

### Tools

* `/dapp/export`
* Merchant Dapp
* NowNodes → Stellar

---

## 🎯 GOAL 6 — Activate customers

### Tasks

* Import results into SaaS
* Verify ACTIVE state

### Tools

* `/dapp/import`
* SaaS

---

## 🎯 GOAL 7 — Enable transfers

### Tasks

* Test point transfer
* Verify on-chain

### Tools

* Mobile App
* NowNodes
* Stellar

---

# 🔥 FINAL (what matters)

This is your **MVP system truth**:

👉 Merchant = manage customers + points
👉 Customer = use app + transfer points
👉 IT/Dev = bridge Web2 ↔ Web3

---

And your **core promise is satisfied**:

> Web2 experience
> powered by Web3 infra
> without users knowing it

---

You can now hand this directly to Codex.

[1]: https://www.sitepoint.com/an-introduction-to-user-journey-maps/?utm_source=chatgpt.com "An Introduction to User Journey Maps — SitePoint"
