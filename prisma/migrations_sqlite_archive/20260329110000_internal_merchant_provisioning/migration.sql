-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Merchant" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "apiKey" TEXT NOT NULL,
    "assetCode" TEXT NOT NULL,
    "network" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "notes" TEXT,
    "configJson" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_Merchant" ("apiKey", "assetCode", "configJson", "createdAt", "id", "name", "network", "updatedAt")
SELECT "apiKey", "assetCode", "configJson", "createdAt", "id", "name", "network", "updatedAt" FROM "Merchant";
DROP TABLE "Merchant";
ALTER TABLE "new_Merchant" RENAME TO "Merchant";
CREATE UNIQUE INDEX "Merchant_apiKey_key" ON "Merchant"("apiKey");
CREATE UNIQUE INDEX "Merchant_assetCode_key" ON "Merchant"("assetCode");

-- CreateTable
CREATE TABLE "MerchantEmployeeCredential" (
    "employeeId" TEXT NOT NULL PRIMARY KEY,
    "loginIdentifier" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "mustResetPassword" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "MerchantEmployeeCredential_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "MerchantEmployee" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "MerchantEmployeeCredential_loginIdentifier_key" ON "MerchantEmployeeCredential"("loginIdentifier");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
