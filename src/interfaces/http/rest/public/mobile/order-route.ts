import type { FastifyInstance } from "fastify";
import { ZodError, z } from "zod";
import { AppError, ok } from "../../../../../core/errors.js";
import { PrismaCatalogOrderRepository } from "../../../../../infrastructure/persistence/prisma/catalog-order-prisma-repository.js";
import { PrismaMerchantCustomerRepository } from "../../../../../infrastructure/persistence/prisma/merchant-customer-prisma-repository.js";
import { PrismaProductRepository } from "../../../../../infrastructure/persistence/prisma/product-prisma-repository.js";
import { authenticateMobileUser } from "../mobile-user-auth.js";

const orderRepository = new PrismaCatalogOrderRepository();
const customerRepository = new PrismaMerchantCustomerRepository();
const productRepository = new PrismaProductRepository();

const createOrderSchema = z.object({
  address: z.string().trim().min(1),
  billingPhoneNumber: z.string().trim().min(1),
  items: z
    .array(
      z.object({
        productId: z.string().trim().min(1),
        quantity: z.number().int().positive(),
      }),
    )
    .min(1),
});

const listOrdersQuerySchema = z.object({
  status: z.enum(["PENDING", "DELIVERED", "CANCELLED"]).optional(),
});

const formatOrderSummary = (
  order: Awaited<ReturnType<PrismaCatalogOrderRepository["create"]>>["order"],
) => ({
  id: order.id,
  status: order.status,
  address: order.address,
  billingPhoneNumber: order.billingPhoneNumber,
  itemCount: order.itemCount,
  totalAmount: order.totalAmount,
  createdAt: order.createdAt.toISOString(),
  updatedAt: order.updatedAt.toISOString(),
});

const formatOrderItem = (
  item: Awaited<ReturnType<PrismaCatalogOrderRepository["create"]>>["items"][number],
) => ({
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
});

export const registerMobileOrderRoutes = (app: FastifyInstance) => {
  app.post("/api/v1/mobile/orders", async (request) => {
    try {
      const { merchant, user } = await authenticateMobileUser(request);
      const input = createOrderSchema.parse(request.body);
      const internalUserId = `${merchant.id}:${user.id}`;
      const customer = await customerRepository.findByMerchantAndInternalUserId(
        merchant.id,
        internalUserId,
      );

      if (!customer) {
        throw new AppError({
          code: "NOT_FOUND",
          message: "Merchant customer not found for mobile user.",
          statusCode: 404,
        });
      }

      const orderItems = [];
      for (const item of input.items) {
        const product = await productRepository.findByMerchantAndId(merchant.id, item.productId);

        if (!product) {
          throw new AppError({
            code: "NOT_FOUND",
            message: `Product ${item.productId} not found.`,
            statusCode: 404,
          });
        }

        if (product.status !== "ACTIVE") {
          throw new AppError({
            code: "INVALID_STATUS_TRANSITION",
            message: `Product ${product.name} is not available.`,
            statusCode: 409,
          });
        }

        orderItems.push({
          productId: product.id,
          productType: product.productType,
          productName: product.name,
          productDescription: product.description,
          productImageUrl: product.imageUrl,
          unitPrice: product.price,
          quantity: item.quantity,
          subtotal: product.price * item.quantity,
        });
      }

      const created = await orderRepository.create({
        merchantId: merchant.id,
        customerId: customer.id,
        address: input.address,
        billingPhoneNumber: input.billingPhoneNumber,
        items: orderItems,
      });

      return ok(formatOrderSummary(created.order));
    } catch (error) {
      if (error instanceof ZodError) {
        throw new AppError({
          code: "VALIDATION_ERROR",
          message: "Invalid order payload",
          statusCode: 400,
          details: error.issues,
        });
      }

      throw error;
    }
  });

  app.get("/api/v1/mobile/orders", async (request) => {
    try {
      const { merchant, user } = await authenticateMobileUser(request);
      const query = listOrdersQuerySchema.parse(request.query ?? {});
      const internalUserId = `${merchant.id}:${user.id}`;
      const customer = await customerRepository.findByMerchantAndInternalUserId(
        merchant.id,
        internalUserId,
      );

      if (!customer) {
        throw new AppError({
          code: "NOT_FOUND",
          message: "Merchant customer not found for mobile user.",
          statusCode: 404,
        });
      }

      const orders = await orderRepository.listByCustomer(customer.id, query.status);
      return ok({
        items: orders.map(formatOrderSummary),
        total: orders.length,
      });
    } catch (error) {
      if (error instanceof ZodError) {
        throw new AppError({
          code: "VALIDATION_ERROR",
          message: "Invalid order list query",
          statusCode: 400,
          details: error.issues,
        });
      }

      throw error;
    }
  });

  app.get("/api/v1/mobile/orders/:orderId", async (request) => {
    const { merchant, user } = await authenticateMobileUser(request);
    const { orderId } = request.params as { orderId: string };
    const internalUserId = `${merchant.id}:${user.id}`;
    const customer = await customerRepository.findByMerchantAndInternalUserId(
      merchant.id,
      internalUserId,
    );

    if (!customer) {
      throw new AppError({
        code: "NOT_FOUND",
        message: "Merchant customer not found for mobile user.",
        statusCode: 404,
      });
    }

    const result = await orderRepository.findByCustomerAndId(customer.id, orderId);
    if (!result) {
      throw new AppError({
        code: "NOT_FOUND",
        message: "Order not found.",
        statusCode: 404,
      });
    }

    return ok({
      ...formatOrderSummary(result.order),
      items: result.items.map(formatOrderItem),
    });
  });
};
