import { randomUUID } from "node:crypto";
import { prisma } from "./client.js";
import type { ProductTypeValue } from "./product-prisma-repository.js";

export type CatalogOrderStatusValue = "PENDING" | "DELIVERED" | "CANCELLED";

export interface CatalogOrderItemRecord {
  id: string;
  orderId: string;
  productId: string;
  productType: ProductTypeValue;
  productName: string;
  productDescription: string;
  productImageUrl: string | null;
  unitPrice: number;
  quantity: number;
  subtotal: number;
  status: CatalogOrderStatusValue;
  createdAt: Date;
  updatedAt: Date;
}

export interface CatalogOrderRecord {
  id: string;
  merchantId: string;
  customerId: string;
  address: string;
  billingPhoneNumber: string;
  status: CatalogOrderStatusValue;
  itemCount: number;
  totalAmount: number;
  createdAt: Date;
  updatedAt: Date;
}

const mapOrder = (order: CatalogOrderRecord): CatalogOrderRecord => ({
  ...order,
});

const mapOrderItem = (item: CatalogOrderItemRecord): CatalogOrderItemRecord => ({
  ...item,
});

interface CatalogOrderWithItemsRecord extends CatalogOrderRecord {
  items: CatalogOrderItemRecord[];
}

interface CatalogOrderWithCustomerRecord extends CatalogOrderRecord {
  customer: {
    id: string;
    merchantId: string;
    externalCustomerId: string;
    internalUserId: string;
    displayName: string | null;
    phoneNumber: string | null;
    email: string | null;
    status: "ACTIVE" | "SUSPENDED" | "DELETED";
    metadataJson: string | null;
    createdAt: Date;
    updatedAt: Date;
  };
}

interface CatalogOrderWithCustomerAndItemsRecord
  extends CatalogOrderWithCustomerRecord {
  items: CatalogOrderItemRecord[];
}

const catalogOrderClient = prisma as typeof prisma & {
  catalogOrder: {
    create: (args: unknown) => Promise<CatalogOrderRecord>;
    findMany: (args: unknown) => Promise<CatalogOrderRecord[]>;
    findFirst: (args: unknown) => Promise<CatalogOrderWithItemsRecord | null>;
    update: (args: unknown) => Promise<CatalogOrderRecord>;
  };
  catalogOrderItem: {
    create: (args: unknown) => Promise<CatalogOrderItemRecord>;
    updateMany: (args: unknown) => Promise<unknown>;
  };
  $transaction: typeof prisma.$transaction;
};

const castCatalogOrderTransactionClient = (tx: unknown) =>
  tx as {
    catalogOrder: {
      create: (args: unknown) => Promise<CatalogOrderRecord>;
      update: (args: unknown) => Promise<CatalogOrderRecord>;
    };
    catalogOrderItem: {
      create: (args: unknown) => Promise<CatalogOrderItemRecord>;
      updateMany: (args: unknown) => Promise<unknown>;
    };
  };

export class PrismaCatalogOrderRepository {
  async create(input: {
    merchantId: string;
    customerId: string;
    address: string;
    billingPhoneNumber: string;
    items: Array<{
      productId: string;
      productType: ProductTypeValue;
      productName: string;
      productDescription: string;
      productImageUrl?: string | null;
      unitPrice: number;
      quantity: number;
      subtotal: number;
    }>;
  }): Promise<{
    order: CatalogOrderRecord;
    items: CatalogOrderItemRecord[];
  }> {
    const orderId = randomUUID();

    const created = await catalogOrderClient.$transaction(async (tx) => {
      const transactionClient = castCatalogOrderTransactionClient(tx);
      const totalAmount = input.items.reduce((sum, item) => sum + item.subtotal, 0);
      const itemCount = input.items.reduce((sum, item) => sum + item.quantity, 0);

      const order = await transactionClient.catalogOrder.create({
        data: {
          id: orderId,
          merchantId: input.merchantId,
          customerId: input.customerId,
          address: input.address,
          billingPhoneNumber: input.billingPhoneNumber,
          status: "PENDING",
          itemCount,
          totalAmount,
        },
      });

      const items = await Promise.all(
        input.items.map((item) =>
          transactionClient.catalogOrderItem.create({
            data: {
              id: randomUUID(),
              orderId,
              productId: item.productId,
              productType: item.productType,
              productName: item.productName,
              productDescription: item.productDescription,
              productImageUrl: item.productImageUrl ?? null,
              unitPrice: item.unitPrice,
              quantity: item.quantity,
              subtotal: item.subtotal,
              status: "PENDING",
            },
          }),
        ),
      );

      return {
        order: mapOrder(order),
        items: items.map(mapOrderItem),
      };
    });

    return created;
  }

  async listByCustomer(
    customerId: string,
    status?: CatalogOrderStatusValue,
  ): Promise<CatalogOrderRecord[]> {
    const orders = await catalogOrderClient.catalogOrder.findMany({
      where: {
        customerId,
        status,
      },
      orderBy: [{ createdAt: "desc" }],
    });

    return orders.map(mapOrder);
  }

  async findByCustomerAndId(
    customerId: string,
    orderId: string,
  ): Promise<{ order: CatalogOrderRecord; items: CatalogOrderItemRecord[] } | null> {
    const order = (await catalogOrderClient.catalogOrder.findFirst({
      where: {
        id: orderId,
        customerId,
      },
      include: {
        items: {
          orderBy: { createdAt: "asc" },
        },
      },
    })) as CatalogOrderWithItemsRecord | null;

    if (!order) {
      return null;
    }

    return {
      order: mapOrder(order),
      items: order.items.map(mapOrderItem),
    };
  }

  async listByMerchant(
    merchantId: string,
    status?: CatalogOrderStatusValue,
  ): Promise<CatalogOrderWithCustomerRecord[]> {
    return (await catalogOrderClient.catalogOrder.findMany({
      where: {
        merchantId,
        status,
      },
      include: {
        customer: true,
      },
      orderBy: [{ createdAt: "desc" }],
    })) as CatalogOrderWithCustomerRecord[];
  }

  async findByMerchantAndId(
    merchantId: string,
    orderId: string,
  ): Promise<CatalogOrderWithCustomerAndItemsRecord | null> {
    return (await catalogOrderClient.catalogOrder.findFirst({
      where: {
        id: orderId,
        merchantId,
      },
      include: {
        customer: true,
        items: {
          orderBy: { createdAt: "asc" },
        },
      },
    })) as CatalogOrderWithCustomerAndItemsRecord | null;
  }

  async updateStatus(
    orderId: string,
    status: CatalogOrderStatusValue,
  ): Promise<CatalogOrderRecord> {
    return catalogOrderClient.$transaction(async (tx) => {
      const transactionClient = castCatalogOrderTransactionClient(tx);

      const order = await transactionClient.catalogOrder.update({
        where: { id: orderId },
        data: { status },
      });

      await transactionClient.catalogOrderItem.updateMany({
        where: { orderId },
        data: { status },
      });

      return mapOrder(order);
    });
  }
}
