import type { FastifyInstance } from "fastify";
import { ZodError, z } from "zod";
import { AppError, ok } from "../../../../../core/errors.js";
import { PrismaCatalogOrderRepository } from "../../../../../infrastructure/persistence/prisma/catalog-order-prisma-repository.js";
import { PrismaWalletLookup } from "../../../../../infrastructure/persistence/prisma/wallet-prisma-lookup.js";
import { authenticateMerchantClusterEmployee } from "../merchant-cluster-auth.js";

const repository = new PrismaCatalogOrderRepository();
const walletLookup = new PrismaWalletLookup();

const listOrdersQuerySchema = z.object({
  status: z.enum(["PENDING", "DELIVERED", "CANCELLED"]).optional(),
});

const updateStatusSchema = z.object({
  status: z.enum(["DELIVERED", "CANCELLED"]),
});

export const registerMerchantOrderRoutes = (app: FastifyInstance) => {
  app.get("/api/v1/merchant/orders", async (request) => {
    try {
      const { merchant } = await authenticateMerchantClusterEmployee(request);
      const query = listOrdersQuerySchema.parse(request.query ?? {});
      const orders = await repository.listByMerchant(merchant.id, query.status);
      const items = await Promise.all(
        orders.map(async (order) => {
          const wallet = await walletLookup.findByUserId(order.customer.internalUserId);
          return {
            id: order.id,
            customerId: order.customerId,
            customerName: order.customer.displayName,
            customerPhoneNumber: order.customer.phoneNumber,
            customerEmail: order.customer.email,
            customerWalletPublicKey: wallet?.publicKey ?? null,
            walletNetwork: wallet?.network ?? null,
            status: order.status,
            itemCount: order.itemCount,
            totalAmount: order.totalAmount,
            createdAt: order.createdAt.toISOString(),
            updatedAt: order.updatedAt.toISOString(),
          };
        }),
      );

      return ok({
        items,
        total: items.length,
      });
    } catch (error) {
      if (error instanceof ZodError) {
        throw new AppError({
          code: "VALIDATION_ERROR",
          message: "Invalid merchant order list query",
          statusCode: 400,
          details: error.issues,
        });
      }

      throw error;
    }
  });

  app.get("/api/v1/merchant/orders/:orderId", async (request) => {
    const { merchant } = await authenticateMerchantClusterEmployee(request);
    const { orderId } = request.params as { orderId: string };
    const order = await repository.findByMerchantAndId(merchant.id, orderId);

    if (!order) {
      throw new AppError({
        code: "NOT_FOUND",
        message: "Order not found.",
        statusCode: 404,
      });
    }

    const wallet = await walletLookup.findByUserId(order.customer.internalUserId);

    return ok({
      id: order.id,
      customerId: order.customerId,
      customerName: order.customer.displayName,
      customerPhoneNumber: order.customer.phoneNumber,
      customerEmail: order.customer.email,
      customerWalletPublicKey: wallet?.publicKey ?? null,
      walletNetwork: wallet?.network ?? null,
      address: order.address,
      status: order.status,
      itemCount: order.itemCount,
      totalAmount: order.totalAmount,
      createdAt: order.createdAt.toISOString(),
      updatedAt: order.updatedAt.toISOString(),
      items: order.items.map((item) => ({
        id: item.id,
        productId: item.productId,
        productType: item.productType,
        productName: item.productName,
        productDescription: item.productDescription,
        productImageUrl: item.productImageUrl,
        unitPrice: item.unitPrice,
        quantity: item.quantity,
        subtotal: item.subtotal,
        status: item.status,
      })),
    });
  });

  app.put("/api/v1/merchant/orders/:orderId/status", async (request) => {
    try {
      const { merchant } = await authenticateMerchantClusterEmployee(request);
      const { orderId } = request.params as { orderId: string };
      const input = updateStatusSchema.parse(request.body);
      const existing = await repository.findByMerchantAndId(merchant.id, orderId);

      if (!existing) {
        throw new AppError({
          code: "NOT_FOUND",
          message: "Order not found.",
          statusCode: 404,
        });
      }

      if (existing.status !== "PENDING") {
        throw new AppError({
          code: "INVALID_STATUS_TRANSITION",
          message: "Only pending orders can be updated in this wedge.",
          statusCode: 409,
        });
      }

      const order = await repository.updateStatus(existing.id, input.status);
      return ok({
        id: order.id,
        status: order.status,
        updatedAt: order.updatedAt.toISOString(),
      });
    } catch (error) {
      if (error instanceof ZodError) {
        throw new AppError({
          code: "VALIDATION_ERROR",
          message: "Invalid merchant order status payload",
          statusCode: 400,
          details: error.issues,
        });
      }

      throw error;
    }
  });
};
