import type { FastifyInstance } from "fastify";
import { ZodError, z } from "zod";
import { AppError, ok } from "../../../../../core/errors.js";
import { PrismaProductRepository } from "../../../../../infrastructure/persistence/prisma/product-prisma-repository.js";
import { authenticateMobileUser } from "../mobile-user-auth.js";

const repository = new PrismaProductRepository();
const listQuerySchema = z.object({
  search: z.string().trim().optional(),
});

const formatMobileProduct = (
  product: Awaited<ReturnType<PrismaProductRepository["create"]>>,
) => ({
  id: product.id,
  productType: product.productType,
  name: product.name,
  description: product.description,
  price: product.price,
  imageUrl: product.imageUrl,
  status: product.status,
});

export const registerMobileProductRoutes = (app: FastifyInstance) => {
  app.get("/api/v1/mobile/products", async (request) => {
    try {
      const { merchant } = await authenticateMobileUser(request);
      const query = listQuerySchema.parse(request.query ?? {});
      const products = await repository.listByMerchant({
        merchantId: merchant.id,
        status: "ACTIVE",
        search: query.search,
      });

      return ok({
        items: products.map(formatMobileProduct),
        total: products.length,
      });
    } catch (error) {
      if (error instanceof ZodError) {
        throw new AppError({
          code: "VALIDATION_ERROR",
          message: "Invalid mobile product list query",
          statusCode: 400,
          details: error.issues,
        });
      }

      throw error;
    }
  });

  app.get("/api/v1/mobile/products/:productId", async (request) => {
    const { merchant } = await authenticateMobileUser(request);
    const { productId } = request.params as { productId: string };
    const product = await repository.findByMerchantAndId(merchant.id, productId);

    if (!product || product.status !== "ACTIVE") {
      throw new AppError({
        code: "NOT_FOUND",
        message: "Product not found.",
        statusCode: 404,
      });
    }

    return ok(formatMobileProduct(product));
  });
};
