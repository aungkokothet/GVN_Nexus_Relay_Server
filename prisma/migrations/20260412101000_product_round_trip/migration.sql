-- CreateEnum
CREATE TYPE "ProductType" AS ENUM ('STANDARD', 'LOYALTY_CARD');

-- CreateEnum
CREATE TYPE "ProductStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'DELETED');

-- CreateEnum
CREATE TYPE "CatalogOrderStatus" AS ENUM ('OUTSTANDING', 'FULFILLED', 'CANCELLED');

-- CreateTable
CREATE TABLE "Product" (
    "id" TEXT NOT NULL,
    "merchantId" TEXT NOT NULL,
    "productType" "ProductType" NOT NULL DEFAULT 'STANDARD',
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "price" INTEGER NOT NULL,
    "imageUrl" TEXT,
    "status" "ProductStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Product_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CatalogOrder" (
    "id" TEXT NOT NULL,
    "merchantId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "billingPhoneNumber" TEXT NOT NULL,
    "status" "CatalogOrderStatus" NOT NULL DEFAULT 'OUTSTANDING',
    "itemCount" INTEGER NOT NULL DEFAULT 0,
    "totalAmount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CatalogOrder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CatalogOrderItem" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "productType" "ProductType" NOT NULL,
    "productName" TEXT NOT NULL,
    "productDescription" TEXT NOT NULL,
    "unitPrice" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "subtotal" INTEGER NOT NULL,
    "status" "CatalogOrderStatus" NOT NULL DEFAULT 'OUTSTANDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CatalogOrderItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Product_merchantId_status_idx" ON "Product"("merchantId", "status");

-- CreateIndex
CREATE INDEX "Product_merchantId_productType_idx" ON "Product"("merchantId", "productType");

-- CreateIndex
CREATE INDEX "CatalogOrder_merchantId_status_createdAt_idx" ON "CatalogOrder"("merchantId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "CatalogOrder_customerId_createdAt_idx" ON "CatalogOrder"("customerId", "createdAt");

-- CreateIndex
CREATE INDEX "CatalogOrderItem_orderId_status_idx" ON "CatalogOrderItem"("orderId", "status");

-- CreateIndex
CREATE INDEX "CatalogOrderItem_productId_idx" ON "CatalogOrderItem"("productId");

-- AddForeignKey
ALTER TABLE "Product"
ADD CONSTRAINT "Product_merchantId_fkey"
FOREIGN KEY ("merchantId") REFERENCES "Merchant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CatalogOrder"
ADD CONSTRAINT "CatalogOrder_merchantId_fkey"
FOREIGN KEY ("merchantId") REFERENCES "Merchant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CatalogOrder"
ADD CONSTRAINT "CatalogOrder_customerId_fkey"
FOREIGN KEY ("customerId") REFERENCES "MerchantCustomer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CatalogOrderItem"
ADD CONSTRAINT "CatalogOrderItem_orderId_fkey"
FOREIGN KEY ("orderId") REFERENCES "CatalogOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CatalogOrderItem"
ADD CONSTRAINT "CatalogOrderItem_productId_fkey"
FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
