import type { FastifyInstance } from "fastify";
import { ZodError, z } from "zod";
import { AppError, ok } from "../../../../../core/errors.js";
import { PrismaProductRepository } from "../../../../../infrastructure/persistence/prisma/product-prisma-repository.js";
import { authenticateMerchantClusterEmployee } from "../merchant-cluster-auth.js";

const repository = new PrismaProductRepository();

const productTypeSchema = z.enum(["STANDARD", "LOYALTY_CARD"]);
const productStatusSchema = z.enum(["ACTIVE", "INACTIVE", "DELETED"]);

const createProductSchema = z.object({
  productType: productTypeSchema.default("STANDARD"),
  name: z.string().trim().min(1),
  description: z.string().trim().min(1),
  price: z.number().int().positive(),
  imageUrl: z.string().trim().url().optional().nullable(),
  status: productStatusSchema.default("ACTIVE"),
});

const updateProductSchema = z.object({
  productType: productTypeSchema.optional(),
  name: z.string().trim().min(1).optional(),
  description: z.string().trim().min(1).optional(),
  price: z.number().int().positive().optional(),
  imageUrl: z.string().trim().url().optional().nullable(),
  status: productStatusSchema.optional(),
});

const listProductQuerySchema = z.object({
  status: productStatusSchema.optional(),
  productType: productTypeSchema.optional(),
  search: z.string().trim().optional(),
});

const importProductsSchema = z.object({
  csv: z.string().min(1),
  dryRun: z.boolean().default(false),
});

const csvHeaders = [
  "productId",
  "name",
  "description",
  "price",
  "imageUrl",
  "productType",
  "status",
] as const;

type CsvHeader = (typeof csvHeaders)[number];

type ParsedCsvRow = Record<CsvHeader, string>;

interface ImportRowResult {
  rowNumber: number;
  action: "create" | "update" | "skip";
  productId: string | null;
  name: string;
  productType: "STANDARD" | "LOYALTY_CARD";
}

interface ImportRowError {
  rowNumber: number;
  name: string;
  message: string;
}

const formatProduct = (product: Awaited<ReturnType<PrismaProductRepository["create"]>>) => ({
  id: product.id,
  merchantId: product.merchantId,
  productType: product.productType,
  name: product.name,
  description: product.description,
  price: product.price,
  imageUrl: product.imageUrl,
  status: product.status,
  createdAt: product.createdAt.toISOString(),
  updatedAt: product.updatedAt.toISOString(),
});

const normalizeHeader = (value: string) =>
  value.trim().replace(/^\uFEFF/, "");

const csvEscape = (value: string | number | null | undefined) => {
  const normalized = value == null ? "" : String(value);
  if (!/[",\n\r]/.test(normalized)) {
    return normalized;
  }

  return `"${normalized.replace(/"/g, "\"\"")}"`;
};

const serializeProductsToCsv = (
  products: Awaited<ReturnType<PrismaProductRepository["listByMerchant"]>>,
) => {
  const lines = [
    csvHeaders.join(","),
    ...products.map((product) =>
      [
        product.id,
        product.name,
        product.description,
        product.price,
        product.imageUrl ?? "",
        product.productType,
        product.status,
      ]
        .map(csvEscape)
        .join(","),
    ),
  ];

  return `${lines.join("\n")}\n`;
};

const parseCsvLine = (line: string): string[] => {
  const values: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let index = 0; index < line.length; index += 1) {
    const character = line[index];
    const nextCharacter = line[index + 1];

    if (character === "\"") {
      if (inQuotes && nextCharacter === "\"") {
        current += "\"";
        index += 1;
        continue;
      }

      inQuotes = !inQuotes;
      continue;
    }

    if (character === "," && !inQuotes) {
      values.push(current);
      current = "";
      continue;
    }

    current += character;
  }

  values.push(current);
  return values.map((value) => value.trim());
};

const parseCsvRows = (csv: string): ParsedCsvRow[] => {
  const normalizedLines = csv
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .filter((line) => line.trim().length > 0);

  if (normalizedLines.length < 2) {
    throw new AppError({
      code: "VALIDATION_ERROR",
      message: "CSV must include a header row and at least one data row.",
      statusCode: 400,
    });
  }

  const headers = parseCsvLine(normalizedLines[0]).map(normalizeHeader);

  const missingHeaders = csvHeaders.filter((header) => !headers.includes(header));
  if (missingHeaders.length > 0) {
    throw new AppError({
      code: "VALIDATION_ERROR",
      message: "CSV is missing required product import headers.",
      statusCode: 400,
      details: { missingHeaders },
    });
  }

  return normalizedLines.slice(1).map((line) => {
    const values = parseCsvLine(line);
    const row = {} as ParsedCsvRow;

    csvHeaders.forEach((header) => {
      const index = headers.indexOf(header);
      row[header] = index >= 0 ? (values[index] ?? "").trim() : "";
    });

    return row;
  });
};

const parsePrice = (value: string, rowNumber: number) => {
  const normalized = value.replace(/,/g, "").trim();
  const parsed = Number(normalized);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new AppError({
      code: "VALIDATION_ERROR",
      message: `Row ${rowNumber}: price must be a positive whole number.`,
      statusCode: 400,
    });
  }

  return parsed;
};

const validateOptionalUrl = (value: string, rowNumber: number) => {
  if (!value.trim()) {
    return null;
  }

  try {
    return z.string().url().parse(value.trim());
  } catch {
    throw new AppError({
      code: "VALIDATION_ERROR",
      message: `Row ${rowNumber}: imageUrl must be a valid URL.`,
      statusCode: 400,
    });
  }
};

const normalizeImportProductType = (
  value: string,
  rowNumber: number,
): "STANDARD" | "LOYALTY_CARD" => {
  const normalized = value.trim().toUpperCase();
  if (!normalized) {
    return "STANDARD";
  }

  if (normalized === "STANDARD" || normalized === "LOYALTY_CARD") {
    return normalized;
  }

  throw new AppError({
    code: "VALIDATION_ERROR",
    message: `Row ${rowNumber}: productType must be STANDARD or LOYALTY_CARD.`,
    statusCode: 400,
  });
};

const normalizeImportStatus = (
  value: string,
  rowNumber: number,
): "ACTIVE" | "INACTIVE" | "DELETED" => {
  const normalized = value.trim().toUpperCase();
  if (!normalized) {
    return "ACTIVE";
  }

  if (
    normalized === "ACTIVE" ||
    normalized === "INACTIVE" ||
    normalized === "DELETED"
  ) {
    return normalized;
  }

  throw new AppError({
    code: "VALIDATION_ERROR",
    message: `Row ${rowNumber}: status must be ACTIVE, INACTIVE, or DELETED.`,
    statusCode: 400,
  });
};

const normalizeLookupKey = (value: string) => value.trim().toLowerCase();

const handleZodError = (error: unknown, message: string) => {
  if (error instanceof ZodError) {
    throw new AppError({
      code: "VALIDATION_ERROR",
      message,
      statusCode: 400,
      details: error.issues,
    });
  }

  throw error;
};

export const registerMerchantProductRoutes = (app: FastifyInstance) => {
  app.get("/api/v1/merchant/products", async (request) => {
    try {
      const { merchant } = await authenticateMerchantClusterEmployee(request);
      const query = listProductQuerySchema.parse(request.query ?? {});
      const products = await repository.listByMerchant({
        merchantId: merchant.id,
        status: query.status,
        productType: query.productType,
        search: query.search,
      });

      return ok({
        items: products.map(formatProduct),
        total: products.length,
      });
    } catch (error) {
      handleZodError(error, "Invalid product list query");
    }
  });

  app.get("/api/v1/merchant/products/export", async (request, reply) => {
    const { merchant } = await authenticateMerchantClusterEmployee(request);
    const products = await repository.listByMerchant({
      merchantId: merchant.id,
    });
    const csv = serializeProductsToCsv(products);
    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");

    reply.header("Content-Type", "text/csv; charset=utf-8");
    reply.header(
      "Content-Disposition",
      `attachment; filename="products-${timestamp}.csv"`,
    );

    return reply.send(csv);
  });

  app.post("/api/v1/merchant/products/import", async (request) => {
    try {
      const { merchant } = await authenticateMerchantClusterEmployee(request);
      const input = importProductsSchema.parse(request.body);
      const rows = parseCsvRows(input.csv);
      const existingProducts = await repository.listByMerchant({
        merchantId: merchant.id,
      });
      const existingById = new Map(
        existingProducts.map((product) => [product.id, product]),
      );
      const existingByName = new Map(
        existingProducts.map((product) => [normalizeLookupKey(product.name), product]),
      );

      const rowErrors: ImportRowError[] = [];
      const rowResults: ImportRowResult[] = [];
      let loyaltyCardRows = 0;

      const operations = rows.map((row, index) => {
        const rowNumber = index + 2;

        try {
          const name = row.name.trim();
          const description = row.description.trim();

          if (!name) {
            throw new AppError({
              code: "VALIDATION_ERROR",
              message: `Row ${rowNumber}: name is required.`,
              statusCode: 400,
            });
          }

          const productType = normalizeImportProductType(row.productType, rowNumber);
          const status = normalizeImportStatus(row.status, rowNumber);
          const price = parsePrice(row.price, rowNumber);
          const imageUrl = validateOptionalUrl(row.imageUrl, rowNumber);

          if (productType === "LOYALTY_CARD") {
            loyaltyCardRows += 1;
          }

          const matchedById = row.productId
            ? existingById.get(row.productId.trim()) ?? null
            : null;
          const matchedByName =
            matchedById ?? existingByName.get(normalizeLookupKey(name)) ?? null;

          rowResults.push({
            rowNumber,
            action: matchedByName ? "update" : "create",
            productId: matchedByName?.id ?? null,
            name,
            productType,
          });

          return {
            matchedProductId: matchedByName?.id ?? null,
            payload: {
              productType,
              name,
              description,
              price,
              imageUrl,
              status,
            },
          };
        } catch (error) {
          rowErrors.push({
            rowNumber,
            name: row.name.trim(),
            message:
              error instanceof AppError
                ? error.message
                : "Unable to validate this row.",
          });

          return null;
        }
      });

      if (loyaltyCardRows > 1) {
        rowErrors.push({
          rowNumber: 0,
          name: "",
          message:
            "Only one loyalty-card row can be imported in a single batch from Merchant UI.",
        });
      }

      const summary = {
        totalRows: rows.length,
        created: rowResults.filter((result) => result.action === "create").length,
        updated: rowResults.filter((result) => result.action === "update").length,
        skipped: rowResults.filter((result) => result.action === "skip").length,
        loyaltyCardRows,
        dryRun: input.dryRun,
        errors: rowErrors,
        rows: rowResults,
      };

      if (input.dryRun || rowErrors.length > 0) {
        return ok(summary);
      }

      for (const operation of operations) {
        if (!operation) {
          continue;
        }

        if (operation.matchedProductId) {
          await repository.update({
            id: operation.matchedProductId,
            ...operation.payload,
          });
          continue;
        }

        await repository.create({
          merchantId: merchant.id,
          ...operation.payload,
        });
      }

      return ok(summary);
    } catch (error) {
      handleZodError(error, "Invalid product import payload");
    }
  });

  app.post("/api/v1/merchant/products", async (request) => {
    try {
      const { merchant } = await authenticateMerchantClusterEmployee(request);
      const input = createProductSchema.parse(request.body);
      const product = await repository.create({
        merchantId: merchant.id,
        productType: input.productType,
        name: input.name,
        description: input.description,
        price: input.price,
        imageUrl: input.imageUrl ?? null,
        status: input.status,
      });

      return ok(formatProduct(product));
    } catch (error) {
      handleZodError(error, "Invalid product payload");
    }
  });

  app.get("/api/v1/merchant/products/:productId", async (request) => {
    const { merchant } = await authenticateMerchantClusterEmployee(request);
    const { productId } = request.params as { productId: string };
    const product = await repository.findByMerchantAndId(merchant.id, productId);

    if (!product) {
      throw new AppError({
        code: "NOT_FOUND",
        message: "Product not found.",
        statusCode: 404,
      });
    }

    return ok(formatProduct(product));
  });

  app.put("/api/v1/merchant/products/:productId", async (request) => {
    try {
      const { merchant } = await authenticateMerchantClusterEmployee(request);
      const { productId } = request.params as { productId: string };
      const existing = await repository.findByMerchantAndId(merchant.id, productId);

      if (!existing) {
        throw new AppError({
          code: "NOT_FOUND",
          message: "Product not found.",
          statusCode: 404,
        });
      }

      const input = updateProductSchema.parse(request.body);
      const product = await repository.update({
        id: existing.id,
        productType: input.productType,
        name: input.name,
        description: input.description,
        price: input.price,
        imageUrl: input.imageUrl,
        status: input.status,
      });

      return ok(formatProduct(product));
    } catch (error) {
      handleZodError(error, "Invalid product update payload");
    }
  });

  app.delete("/api/v1/merchant/products/:productId", async (request) => {
    const { merchant } = await authenticateMerchantClusterEmployee(request);
    const { productId } = request.params as { productId: string };
    const existing = await repository.findByMerchantAndId(merchant.id, productId);

    if (!existing) {
      throw new AppError({
        code: "NOT_FOUND",
        message: "Product not found.",
        statusCode: 404,
      });
    }

    await repository.update({
      id: existing.id,
      status: "DELETED",
    });

    return ok({ id: existing.id, deleted: true });
  });
};
