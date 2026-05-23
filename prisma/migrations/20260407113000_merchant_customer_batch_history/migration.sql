CREATE TABLE "MerchantCustomerBatch" (
    "id" TEXT NOT NULL,
    "merchantId" TEXT NOT NULL,
    "batchType" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "fileName" TEXT,
    "customerCount" INTEGER NOT NULL DEFAULT 0,
    "requestJson" TEXT,
    "resultJson" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MerchantCustomerBatch_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "MerchantCustomerBatch_merchantId_createdAt_idx" ON "MerchantCustomerBatch"("merchantId", "createdAt");
CREATE INDEX "MerchantCustomerBatch_batchType_status_idx" ON "MerchantCustomerBatch"("batchType", "status");

ALTER TABLE "MerchantCustomerBatch"
ADD CONSTRAINT "MerchantCustomerBatch_merchantId_fkey"
FOREIGN KEY ("merchantId") REFERENCES "Merchant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
