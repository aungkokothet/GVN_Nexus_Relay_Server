import { randomUUID } from "node:crypto";
import { prisma } from "./client.js";

export type ProductTypeValue = "STANDARD" | "LOYALTY_CARD";
export type ProductStatusValue = "ACTIVE" | "INACTIVE" | "DELETED";

export interface ProductRecord {
  id: string;
  merchantId: string;
  productType: ProductTypeValue;
  name: string;
  description: string;
  price: number;
  imageUrl: string | null;
  status: ProductStatusValue;
  createdAt: Date;
  updatedAt: Date;
}

const mapProduct = (product: ProductRecord): ProductRecord => ({
  ...product,
});

const productClient = prisma as typeof prisma & {
  product: {
    create: (args: unknown) => Promise<ProductRecord>;
    findFirst: (args: unknown) => Promise<ProductRecord | null>;
    findMany: (args: unknown) => Promise<ProductRecord[]>;
    update: (args: unknown) => Promise<ProductRecord>;
  };
};

export class PrismaProductRepository {
  async create(record: {
    merchantId: string;
    productType: ProductTypeValue;
    name: string;
    description: string;
    price: number;
    imageUrl?: string | null;
    status: ProductStatusValue;
  }): Promise<ProductRecord> {
    const product = await productClient.product.create({
      data: {
        id: randomUUID(),
        merchantId: record.merchantId,
        productType: record.productType,
        name: record.name,
        description: record.description,
        price: record.price,
        imageUrl: record.imageUrl ?? null,
        status: record.status,
      },
    });

    return mapProduct(product);
  }

  async findByMerchantAndId(
    merchantId: string,
    productId: string,
  ): Promise<ProductRecord | null> {
    const product = await productClient.product.findFirst({
      where: {
        id: productId,
        merchantId,
      },
    });

    return product ? mapProduct(product) : null;
  }

  async listByMerchant(input: {
    merchantId: string;
    status?: ProductStatusValue;
    productType?: ProductTypeValue;
    search?: string;
  }): Promise<ProductRecord[]> {
    const search = input.search?.trim();

    const products = await productClient.product.findMany({
      where: {
        merchantId: input.merchantId,
        status: input.status,
        productType: input.productType,
        ...(search
          ? {
              OR: [
                { name: { contains: search, mode: "insensitive" } },
                { description: { contains: search, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      orderBy: [{ createdAt: "desc" }],
    });

    return products.map(mapProduct);
  }

  async update(record: {
    id: string;
    productType?: ProductTypeValue;
    name?: string;
    description?: string;
    price?: number;
    imageUrl?: string | null;
    status?: ProductStatusValue;
  }): Promise<ProductRecord> {
    const product = await productClient.product.update({
      where: { id: record.id },
      data: {
        productType: record.productType,
        name: record.name,
        description: record.description,
        price: record.price,
        imageUrl: record.imageUrl,
        status: record.status,
      },
    });

    return mapProduct(product);
  }
}
