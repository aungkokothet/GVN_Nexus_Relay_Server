-- Rename order status enum values from the initial commerce wording
-- to the customer-facing loyalty-card wording.
CREATE TYPE "CatalogOrderStatus_new" AS ENUM ('PENDING', 'DELIVERED', 'CANCELLED');

ALTER TABLE "CatalogOrder" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "CatalogOrderItem" ALTER COLUMN "status" DROP DEFAULT;

ALTER TABLE "CatalogOrder"
  ALTER COLUMN "status" TYPE "CatalogOrderStatus_new"
  USING (
    CASE "status"::text
      WHEN 'OUTSTANDING' THEN 'PENDING'
      WHEN 'FULFILLED' THEN 'DELIVERED'
      WHEN 'CANCELLED' THEN 'CANCELLED'
    END
  )::"CatalogOrderStatus_new";

ALTER TABLE "CatalogOrderItem"
  ALTER COLUMN "status" TYPE "CatalogOrderStatus_new"
  USING (
    CASE "status"::text
      WHEN 'OUTSTANDING' THEN 'PENDING'
      WHEN 'FULFILLED' THEN 'DELIVERED'
      WHEN 'CANCELLED' THEN 'CANCELLED'
    END
  )::"CatalogOrderStatus_new";

DROP TYPE "CatalogOrderStatus";
ALTER TYPE "CatalogOrderStatus_new" RENAME TO "CatalogOrderStatus";

ALTER TABLE "CatalogOrder" ALTER COLUMN "status" SET DEFAULT 'PENDING';
ALTER TABLE "CatalogOrderItem" ALTER COLUMN "status" SET DEFAULT 'PENDING';

-- Create enum for owned loyalty-card lifecycle.
CREATE TYPE "OwnedLoyaltyCardStatus" AS ENUM ('ACTIVE', 'CANCELLED', 'REVOKED');

-- Create loyalty-card batch extension table.
CREATE TABLE "LoyaltyCardInfo" (
  "productId" TEXT NOT NULL,
  "batchNumber" TEXT NOT NULL,
  "issuerBusinessName" TEXT NOT NULL,
  "termsCondition" TEXT NOT NULL,
  "expireDate" TIMESTAMP(3) NOT NULL,
  "cardIdPrefix" TEXT NOT NULL,
  "isFoc" BOOLEAN NOT NULL DEFAULT false,
  "merchantPrivateNote" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "LoyaltyCardInfo_pkey" PRIMARY KEY ("productId")
);

CREATE UNIQUE INDEX "LoyaltyCardInfo_batchNumber_key" ON "LoyaltyCardInfo"("batchNumber");

ALTER TABLE "LoyaltyCardInfo"
  ADD CONSTRAINT "LoyaltyCardInfo_productId_fkey"
  FOREIGN KEY ("productId") REFERENCES "Product"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

-- Create delivered customer-owned card snapshot table.
CREATE TABLE "OwnedLoyaltyCard" (
  "id" TEXT NOT NULL,
  "customerOwnedCode" TEXT NOT NULL,
  "merchantId" TEXT NOT NULL,
  "customerId" TEXT NOT NULL,
  "productId" TEXT NOT NULL,
  "orderId" TEXT NOT NULL,
  "orderItemId" TEXT NOT NULL,
  "status" "OwnedLoyaltyCardStatus" NOT NULL DEFAULT 'ACTIVE',
  "deliveredAt" TIMESTAMP(3) NOT NULL,
  "snapshotMerchantCode" TEXT NOT NULL,
  "snapshotMerchantName" TEXT NOT NULL,
  "snapshotProductName" TEXT NOT NULL,
  "snapshotProductDescription" TEXT NOT NULL,
  "snapshotImageUrl" TEXT,
  "snapshotBatchNumber" TEXT NOT NULL,
  "snapshotIssuerBusinessName" TEXT NOT NULL,
  "snapshotTermsCondition" TEXT NOT NULL,
  "snapshotIssueDate" TIMESTAMP(3) NOT NULL,
  "snapshotExpireDate" TIMESTAMP(3) NOT NULL,
  "snapshotPrice" INTEGER NOT NULL,
  "snapshotIsFoc" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "OwnedLoyaltyCard_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "OwnedLoyaltyCard_customerOwnedCode_key" ON "OwnedLoyaltyCard"("customerOwnedCode");
CREATE INDEX "OwnedLoyaltyCard_merchantId_productId_deliveredAt_idx" ON "OwnedLoyaltyCard"("merchantId", "productId", "deliveredAt");
CREATE INDEX "OwnedLoyaltyCard_customerId_deliveredAt_idx" ON "OwnedLoyaltyCard"("customerId", "deliveredAt");
CREATE INDEX "OwnedLoyaltyCard_orderId_idx" ON "OwnedLoyaltyCard"("orderId");
CREATE INDEX "OwnedLoyaltyCard_orderItemId_idx" ON "OwnedLoyaltyCard"("orderItemId");

ALTER TABLE "OwnedLoyaltyCard"
  ADD CONSTRAINT "OwnedLoyaltyCard_merchantId_fkey"
  FOREIGN KEY ("merchantId") REFERENCES "Merchant"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "OwnedLoyaltyCard"
  ADD CONSTRAINT "OwnedLoyaltyCard_customerId_fkey"
  FOREIGN KEY ("customerId") REFERENCES "MerchantCustomer"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "OwnedLoyaltyCard"
  ADD CONSTRAINT "OwnedLoyaltyCard_productId_fkey"
  FOREIGN KEY ("productId") REFERENCES "Product"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "OwnedLoyaltyCard"
  ADD CONSTRAINT "OwnedLoyaltyCard_orderId_fkey"
  FOREIGN KEY ("orderId") REFERENCES "CatalogOrder"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "OwnedLoyaltyCard"
  ADD CONSTRAINT "OwnedLoyaltyCard_orderItemId_fkey"
  FOREIGN KEY ("orderItemId") REFERENCES "CatalogOrderItem"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
