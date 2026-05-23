-- CreateEnum
CREATE TYPE "WalletStatus" AS ENUM ('CREATED', 'ACTIVE', 'SUSPENDED', 'DELETED');

-- CreateEnum
CREATE TYPE "WalletNetwork" AS ENUM ('TESTNET', 'MAINNET');

-- CreateEnum
CREATE TYPE "WalletType" AS ENUM ('USER', 'ISSUER', 'TREASURY', 'SYSTEM');

-- CreateEnum
CREATE TYPE "MerchantStatus" AS ENUM ('CREATED', 'ACTIVE', 'SUSPENDED', 'DELETED');

-- CreateEnum
CREATE TYPE "MerchantActorStatus" AS ENUM ('ACTIVE', 'SUSPENDED', 'DELETED');

-- CreateEnum
CREATE TYPE "MerchantEmployeeRole" AS ENUM ('OWNER', 'ADMIN', 'MANAGER', 'CASHIER', 'STAFF');

-- CreateTable
CREATE TABLE "Wallet" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "publicKey" TEXT NOT NULL,
    "status" "WalletStatus" NOT NULL,
    "network" "WalletNetwork" NOT NULL,
    "walletType" "WalletType" NOT NULL DEFAULT 'USER',
    "lastUsedAt" TIMESTAMP(3),
    "suspendedReason" TEXT,
    "metadata" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Wallet_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SensitiveData" (
    "walletId" TEXT NOT NULL,
    "encryptedSecretKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SensitiveData_pkey" PRIMARY KEY ("walletId")
);

-- CreateTable
CREATE TABLE "Merchant" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "apiKey" TEXT NOT NULL,
    "assetCode" TEXT NOT NULL,
    "network" TEXT NOT NULL,
    "status" "MerchantStatus" NOT NULL DEFAULT 'ACTIVE',
    "notes" TEXT,
    "configJson" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Merchant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MerchantCustomer" (
    "id" TEXT NOT NULL,
    "merchantId" TEXT NOT NULL,
    "externalCustomerId" TEXT NOT NULL,
    "internalUserId" TEXT NOT NULL,
    "displayName" TEXT,
    "phoneNumber" TEXT,
    "email" TEXT,
    "status" "MerchantActorStatus" NOT NULL DEFAULT 'ACTIVE',
    "metadataJson" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MerchantCustomer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MerchantEmployee" (
    "id" TEXT NOT NULL,
    "merchantId" TEXT NOT NULL,
    "externalEmployeeId" TEXT NOT NULL,
    "internalEmployeeId" TEXT NOT NULL,
    "role" "MerchantEmployeeRole" NOT NULL DEFAULT 'STAFF',
    "displayName" TEXT,
    "phoneNumber" TEXT,
    "email" TEXT,
    "status" "MerchantActorStatus" NOT NULL DEFAULT 'ACTIVE',
    "metadataJson" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MerchantEmployee_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MerchantEmployeeCredential" (
    "employeeId" TEXT NOT NULL,
    "loginIdentifier" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "mustResetPassword" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MerchantEmployeeCredential_pkey" PRIMARY KEY ("employeeId")
);

-- CreateIndex
CREATE UNIQUE INDEX "Wallet_userId_key" ON "Wallet"("userId");

-- CreateIndex
CREATE INDEX "Wallet_publicKey_idx" ON "Wallet"("publicKey");

-- CreateIndex
CREATE UNIQUE INDEX "Merchant_apiKey_key" ON "Merchant"("apiKey");

-- CreateIndex
CREATE UNIQUE INDEX "Merchant_assetCode_key" ON "Merchant"("assetCode");

-- CreateIndex
CREATE UNIQUE INDEX "MerchantCustomer_internalUserId_key" ON "MerchantCustomer"("internalUserId");

-- CreateIndex
CREATE INDEX "MerchantCustomer_merchantId_idx" ON "MerchantCustomer"("merchantId");

-- CreateIndex
CREATE UNIQUE INDEX "MerchantCustomer_merchantId_externalCustomerId_key" ON "MerchantCustomer"("merchantId", "externalCustomerId");

-- CreateIndex
CREATE UNIQUE INDEX "MerchantEmployee_internalEmployeeId_key" ON "MerchantEmployee"("internalEmployeeId");

-- CreateIndex
CREATE INDEX "MerchantEmployee_merchantId_idx" ON "MerchantEmployee"("merchantId");

-- CreateIndex
CREATE UNIQUE INDEX "MerchantEmployee_merchantId_externalEmployeeId_key" ON "MerchantEmployee"("merchantId", "externalEmployeeId");

-- CreateIndex
CREATE UNIQUE INDEX "MerchantEmployeeCredential_loginIdentifier_key" ON "MerchantEmployeeCredential"("loginIdentifier");

-- AddForeignKey
ALTER TABLE "SensitiveData" ADD CONSTRAINT "SensitiveData_walletId_fkey" FOREIGN KEY ("walletId") REFERENCES "Wallet"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MerchantCustomer" ADD CONSTRAINT "MerchantCustomer_merchantId_fkey" FOREIGN KEY ("merchantId") REFERENCES "Merchant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MerchantEmployee" ADD CONSTRAINT "MerchantEmployee_merchantId_fkey" FOREIGN KEY ("merchantId") REFERENCES "Merchant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MerchantEmployeeCredential" ADD CONSTRAINT "MerchantEmployeeCredential_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "MerchantEmployee"("id") ON DELETE CASCADE ON UPDATE CASCADE;
