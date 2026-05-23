-- CreateTable
CREATE TABLE "MerchantCustomer" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "merchantId" TEXT NOT NULL,
    "externalCustomerId" TEXT NOT NULL,
    "internalUserId" TEXT NOT NULL,
    "displayName" TEXT,
    "phoneNumber" TEXT,
    "email" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "metadataJson" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "MerchantCustomer_merchantId_fkey" FOREIGN KEY ("merchantId") REFERENCES "Merchant" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "MerchantEmployee" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "merchantId" TEXT NOT NULL,
    "externalEmployeeId" TEXT NOT NULL,
    "internalEmployeeId" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'STAFF',
    "displayName" TEXT,
    "phoneNumber" TEXT,
    "email" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "metadataJson" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "MerchantEmployee_merchantId_fkey" FOREIGN KEY ("merchantId") REFERENCES "Merchant" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "MerchantCustomer_internalUserId_key" ON "MerchantCustomer"("internalUserId");

-- CreateIndex
CREATE UNIQUE INDEX "MerchantCustomer_merchantId_externalCustomerId_key" ON "MerchantCustomer"("merchantId", "externalCustomerId");

-- CreateIndex
CREATE INDEX "MerchantCustomer_merchantId_idx" ON "MerchantCustomer"("merchantId");

-- CreateIndex
CREATE UNIQUE INDEX "MerchantEmployee_internalEmployeeId_key" ON "MerchantEmployee"("internalEmployeeId");

-- CreateIndex
CREATE UNIQUE INDEX "MerchantEmployee_merchantId_externalEmployeeId_key" ON "MerchantEmployee"("merchantId", "externalEmployeeId");

-- CreateIndex
CREATE INDEX "MerchantEmployee_merchantId_idx" ON "MerchantEmployee"("merchantId");
