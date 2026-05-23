import { pathToFileURL } from "node:url";
import Fastify from "fastify";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import type { FastifyInstance, FastifyRequest } from "fastify";
import type { OpenAPIV3 } from "openapi-types";
import { ok } from "./core/errors.js";
import { registerErrorHandler } from "./interfaces/http/rest/error-handler.js";
import { assertAdminDocsAccess } from "./interfaces/http/rest/internal/admin-auth.js";
import {
  createMerchantEmployeeBodySchema,
  createMerchantEmployeeSuccessResponseSchema,
  listMerchantsSuccessResponseSchema,
  listMerchantEmployeesSuccessResponseSchema,
  merchantDetailSuccessResponseSchema,
  merchantEmployeeDetailSuccessResponseSchema,
  merchantEmployeeStatusSuccessResponseSchema,
  onboardMerchantBodyExample,
  onboardMerchantBodySchema,
  onboardMerchantSuccessResponseSchema,
  registerMerchantInternalRoutes,
  resetMerchantEmployeePasswordBodySchema,
  resetMerchantEmployeePasswordSuccessResponseSchema,
  rotateMerchantApiKeySuccessResponseSchema,
  updateMerchantBodySchema,
  updateMerchantEmployeeBodySchema,
  updateMerchantEmployeeSuccessResponseSchema,
  updateMerchantSuccessResponseSchema,
} from "./interfaces/http/rest/internal/merchant/onboard-route.js";
import {
  registerMerchantCustomerBodySchema,
  registerMerchantCustomerSuccessResponseSchema,
  registerMerchantEmployeeBodySchema,
  registerMerchantEmployeeSuccessResponseSchema,
  registerMerchantPublicRoutes,
} from "./interfaces/http/rest/public/merchant/registration-route.js";
import {
  merchantBalanceResponseSchema,
  registerMerchantBalanceRoutes,
} from "./interfaces/http/rest/public/merchant/balance-route.js";
import { registerMerchantCustomerRuntimeRoutes } from "./interfaces/http/rest/public/merchant/customer-runtime-route.js";
import {
  merchantRuntimeAuthSuccessResponseSchema,
  merchantRuntimeChangePasswordBodySchema,
  merchantRuntimeChangePasswordResponseSchema,
  merchantRuntimeLoginBodySchema,
  merchantRuntimeMeResponseSchema,
  registerMerchantRuntimeAuthRoutes,
} from "./interfaces/http/rest/public/merchant/runtime-auth-route.js";
import { registerMobileAuthRoutes } from "./interfaces/http/rest/public/mobile/auth-route.js";
import { registerMobileOrderRoutes } from "./interfaces/http/rest/public/mobile/order-route.js";
import { registerMobileProductRoutes } from "./interfaces/http/rest/public/mobile/product-route.js";
import { registerMobileWalletRoutes } from "./interfaces/http/rest/public/mobile/wallet-route.js";
import { registerMerchantOrderRoutes } from "./interfaces/http/rest/public/merchant/order-route.js";
import { registerMerchantProductRoutes } from "./interfaces/http/rest/public/merchant/product-route.js";

const defaultAllowedOrigins = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:4173",
  "http://127.0.0.1:4173",
];

const getAllowedCorsOrigins = () => {
  const configuredOrigins = process.env.CORS_ALLOWED_ORIGINS
    ?.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  return new Set(
    configuredOrigins && configuredOrigins.length > 0
      ? configuredOrigins
      : defaultAllowedOrigins,
  );
};

const applyCors = (app: FastifyInstance) => {
  const allowedOrigins = getAllowedCorsOrigins();
  const allowedHeaders =
    "Origin, X-Requested-With, Content-Type, Accept, Authorization, x-merchant-api-key";
  const allowedMethods = "GET, POST, PATCH, PUT, DELETE, OPTIONS";

  app.addHook("onRequest", async (request, reply) => {
    const origin = request.headers.origin;

    if (origin && allowedOrigins.has(origin)) {
      reply.header("Access-Control-Allow-Origin", origin);
      reply.header("Vary", "Origin");
      reply.header("Access-Control-Allow-Headers", allowedHeaders);
      reply.header("Access-Control-Allow-Methods", allowedMethods);
    }

    if (request.method === "OPTIONS") {
      reply.status(204).send();
    }
  });

  app.options("/*", async (_request, reply) => reply.status(204).send());
};

const openApiSecuritySchemes: OpenAPIV3.ComponentsObject["securitySchemes"] = {
  adminBearerAuth: {
    type: "http",
    scheme: "bearer",
    bearerFormat: "password",
  },
  merchantBearerAuth: {
    type: "http",
    scheme: "bearer",
    bearerFormat: "apiKey",
  },
  merchantEmployeeBearerAuth: {
    type: "http",
    scheme: "bearer",
    bearerFormat: "session",
  },
};

const mobileRegisterBodySchema: OpenAPIV3.SchemaObject = {
  type: "object",
  required: ["firstName", "lastName", "email", "phone", "password", "userType"],
  properties: {
    firstName: { type: "string" },
    lastName: { type: "string" },
    email: { type: "string", format: "email" },
    phone: { type: "string" },
    password: { type: "string", minLength: 6 },
    userType: { type: "string" },
  },
};

const mobileRegisterResponseSchema: OpenAPIV3.SchemaObject = {
  type: "object",
  properties: {
    code: { type: "string", example: "OK" },
    data: {
      type: "object",
      properties: {
        id: { type: "string" },
        firstName: { type: "string" },
        lastName: { type: "string" },
        email: { type: "string", nullable: true },
        phone: { type: "string" },
        userType: { type: "string" },
        createdAt: { type: "string", format: "date-time" },
      },
    },
  },
};

const mobileLoginBodySchema: OpenAPIV3.SchemaObject = {
  type: "object",
  required: ["phone", "password"],
  properties: {
    phone: { type: "string" },
    password: { type: "string", minLength: 6 },
  },
};

const mobileLoginResponseSchema: OpenAPIV3.SchemaObject = {
  type: "object",
  properties: {
    code: { type: "string", example: "OK" },
    token: { type: "string" },
    data: {
      type: "object",
      properties: {
        id: { type: "string" },
        firstName: { type: "string" },
        lastName: { type: "string" },
        email: { type: "string", nullable: true },
        phone: { type: "string" },
        userType: { type: "string" },
      },
    },
  },
};

const mobileErrorResponseSchema: OpenAPIV3.SchemaObject = {
  type: "object",
  properties: {
    statusCode: { type: "integer" },
    code: { type: "string", nullable: true },
    message: { type: "string" },
  },
};

const mobileMerchantApiKeyHeaderParameter: OpenAPIV3.ParameterObject = {
  in: "header",
  name: "x-merchant-api-key",
  required: true,
  schema: { type: "string" },
  description: "Merchant API key for the branded mobile app.",
};

const merchantRuntimeApiKeyHeaderParameter: OpenAPIV3.ParameterObject = {
  in: "header",
  name: "x-merchant-api-key",
  required: true,
  schema: { type: "string" },
  description:
    "Merchant API key that must match the authenticated merchant employee's tenant.",
};

const responseEnvelopeSchema = (
  dataSchema: OpenAPIV3.SchemaObject,
): OpenAPIV3.SchemaObject => ({
  type: "object",
  properties: {
    success: { type: "boolean", example: true },
    data: dataSchema,
  },
});

const productSchema: OpenAPIV3.SchemaObject = {
  type: "object",
  properties: {
    id: { type: "string" },
    merchantId: { type: "string" },
    productType: { type: "string", enum: ["STANDARD", "LOYALTY_CARD"] },
    name: { type: "string" },
    description: { type: "string" },
    price: { type: "integer" },
    imageUrl: { type: "string", nullable: true },
    status: { type: "string", enum: ["ACTIVE", "INACTIVE", "DELETED"] },
    createdAt: { type: "string", format: "date-time" },
    updatedAt: { type: "string", format: "date-time" },
  },
};

const merchantCreateProductBodySchema: OpenAPIV3.SchemaObject = {
  type: "object",
  required: ["productType", "name", "description", "price", "status"],
  properties: {
    productType: { type: "string", enum: ["STANDARD", "LOYALTY_CARD"], default: "STANDARD" },
    name: { type: "string" },
    description: { type: "string" },
    price: { type: "integer", minimum: 1 },
    imageUrl: { type: "string", format: "uri", nullable: true },
    status: { type: "string", enum: ["ACTIVE", "INACTIVE", "DELETED"], default: "ACTIVE" },
  },
};

const merchantListProductsResponseSchema = responseEnvelopeSchema({
  type: "object",
  properties: {
    items: {
      type: "array",
      items: productSchema,
    },
    total: { type: "integer" },
  },
});

const merchantProductImportBodySchema: OpenAPIV3.SchemaObject = {
  type: "object",
  required: ["csv"],
  properties: {
    csv: {
      type: "string",
      description: "CSV content including the product import header row.",
    },
    dryRun: {
      type: "boolean",
      default: false,
      description: "Validate the batch and return a preview summary without saving changes.",
    },
  },
};

const merchantProductImportRowSchema: OpenAPIV3.SchemaObject = {
  type: "object",
  properties: {
    rowNumber: { type: "integer" },
    action: { type: "string", enum: ["create", "update", "skip"] },
    productId: { type: "string", nullable: true },
    name: { type: "string" },
    productType: { type: "string", enum: ["STANDARD", "LOYALTY_CARD"] },
  },
};

const merchantProductImportErrorSchema: OpenAPIV3.SchemaObject = {
  type: "object",
  properties: {
    rowNumber: { type: "integer" },
    name: { type: "string" },
    message: { type: "string" },
  },
};

const merchantProductImportResponseSchema = responseEnvelopeSchema({
  type: "object",
  properties: {
    totalRows: { type: "integer" },
    created: { type: "integer" },
    updated: { type: "integer" },
    skipped: { type: "integer" },
    loyaltyCardRows: { type: "integer" },
    dryRun: { type: "boolean" },
    rows: {
      type: "array",
      items: merchantProductImportRowSchema,
    },
    errors: {
      type: "array",
      items: merchantProductImportErrorSchema,
    },
  },
});

const mobileProductSchema: OpenAPIV3.SchemaObject = {
  type: "object",
  properties: {
    id: { type: "string" },
    productType: { type: "string", enum: ["STANDARD", "LOYALTY_CARD"] },
    name: { type: "string" },
    description: { type: "string" },
    price: { type: "integer" },
    imageUrl: { type: "string", nullable: true },
    status: { type: "string", enum: ["ACTIVE", "INACTIVE", "DELETED"] },
  },
};

const mobileListProductsResponseSchema = responseEnvelopeSchema({
  type: "object",
  properties: {
    items: {
      type: "array",
      items: mobileProductSchema,
    },
    total: { type: "integer" },
  },
});

const mobileCreateOrderBodySchema: OpenAPIV3.SchemaObject = {
  type: "object",
  required: ["address", "billingPhoneNumber", "items"],
  properties: {
    address: { type: "string" },
    billingPhoneNumber: { type: "string" },
    items: {
      type: "array",
      minItems: 1,
      items: {
        type: "object",
        required: ["productId", "quantity"],
        properties: {
          productId: { type: "string" },
          quantity: { type: "integer", minimum: 1 },
        },
      },
    },
  },
};

const orderSummarySchema: OpenAPIV3.SchemaObject = {
  type: "object",
  properties: {
    id: { type: "string" },
    status: { type: "string", enum: ["PENDING", "DELIVERED", "CANCELLED"] },
    address: { type: "string" },
    billingPhoneNumber: { type: "string" },
    itemCount: { type: "integer" },
    totalAmount: { type: "integer" },
    createdAt: { type: "string", format: "date-time" },
    updatedAt: { type: "string", format: "date-time" },
  },
};

const orderItemSchema: OpenAPIV3.SchemaObject = {
  type: "object",
  properties: {
    id: { type: "string" },
    productId: { type: "string" },
    productType: { type: "string", enum: ["STANDARD", "LOYALTY_CARD"] },
    productName: { type: "string" },
    productDescription: { type: "string" },
    productImageUrl: { type: "string", nullable: true },
    unitPrice: { type: "integer" },
    quantity: { type: "integer" },
    subtotal: { type: "integer" },
    status: { type: "string", enum: ["PENDING", "DELIVERED", "CANCELLED"] },
  },
};

const mobileOrdersListResponseSchema = responseEnvelopeSchema({
  type: "object",
  properties: {
    items: { type: "array", items: orderSummarySchema },
    total: { type: "integer" },
  },
});

const mobileOrderDetailResponseSchema = responseEnvelopeSchema({
  type: "object",
  properties: {
    ...orderSummarySchema.properties,
    items: {
      type: "array",
      items: orderItemSchema,
    },
  },
});

const merchantOrderSummarySchema: OpenAPIV3.SchemaObject = {
  type: "object",
  properties: {
    id: { type: "string" },
    customerId: { type: "string" },
    customerName: { type: "string", nullable: true },
    customerPhoneNumber: { type: "string", nullable: true },
    status: { type: "string", enum: ["PENDING", "DELIVERED", "CANCELLED"] },
    itemCount: { type: "integer" },
    totalAmount: { type: "integer" },
    createdAt: { type: "string", format: "date-time" },
    updatedAt: { type: "string", format: "date-time" },
  },
};

const merchantOrdersListResponseSchema = responseEnvelopeSchema({
  type: "object",
  properties: {
    items: { type: "array", items: merchantOrderSummarySchema },
    total: { type: "integer" },
  },
});

const merchantOrderDetailResponseSchema = responseEnvelopeSchema({
  type: "object",
  properties: {
    ...merchantOrderSummarySchema.properties,
    address: { type: "string" },
    items: {
      type: "array",
      items: orderItemSchema,
    },
  },
});

const merchantOrderStatusUpdateBodySchema: OpenAPIV3.SchemaObject = {
  type: "object",
  required: ["status"],
  properties: {
    status: { type: "string", enum: ["DELIVERED", "CANCELLED"] },
  },
};

const merchantOrderStatusUpdateResponseSchema = responseEnvelopeSchema({
  type: "object",
  properties: {
    id: { type: "string" },
    status: { type: "string", enum: ["PENDING", "DELIVERED", "CANCELLED"] },
    updatedAt: { type: "string", format: "date-time" },
  },
});

const merchantCustomerWalletSchema: OpenAPIV3.SchemaObject = {
  type: "object",
  properties: {
    exists: { type: "boolean" },
    walletId: { type: "string", nullable: true },
    publicKey: { type: "string", nullable: true },
    network: { type: "string", nullable: true },
    status: { type: "string", nullable: true },
  },
};

const merchantCustomerRowSchema: OpenAPIV3.SchemaObject = {
  type: "object",
  properties: {
    customerId: { type: "string" },
    externalCustomerId: { type: "string" },
    internalUserId: { type: "string" },
    displayName: { type: "string", nullable: true },
    phoneNumber: { type: "string", nullable: true },
    email: { type: "string", nullable: true },
    status: { type: "string" },
    merchantStatus: { type: "string", enum: ["ACTIVE", "SUSPENDED", "DELETED"] },
    refId1: { type: "string", nullable: true },
    refId2: { type: "string", nullable: true },
    pointsBalance: { type: "number" },
    totalPointsEarned: { type: "number" },
    totalPointsRedeemed: { type: "number" },
    lastActivityAt: { type: "string", nullable: true },
    mobileLinked: { type: "boolean" },
    mobilePasswordResetAt: { type: "string", nullable: true },
    createdAt: { type: "string", format: "date-time" },
    updatedAt: { type: "string", format: "date-time" },
    wallet: merchantCustomerWalletSchema,
  },
};

const merchantCustomersListResponseSchema = responseEnvelopeSchema({
  type: "object",
  properties: {
    customers: {
      type: "array",
      items: merchantCustomerRowSchema,
    },
    count: { type: "integer" },
  },
});

const merchantCustomerMutationBodySchema: OpenAPIV3.SchemaObject = {
  type: "object",
  properties: {
    displayName: { type: "string", nullable: true },
    phoneNumber: { type: "string", nullable: true },
    email: { type: "string", format: "email", nullable: true },
    status: { type: "string", enum: ["ACTIVE", "SUSPENDED", "DELETED"] },
    refId1: { type: "string", nullable: true },
    refId2: { type: "string", nullable: true },
  },
};

const merchantCreateCustomerBodySchema: OpenAPIV3.SchemaObject = {
  ...merchantCustomerMutationBodySchema,
  required: ["displayName", "phoneNumber"],
};

const merchantResetMobilePasswordBodySchema: OpenAPIV3.SchemaObject = {
  type: "object",
  required: ["newPassword"],
  properties: {
    newPassword: { type: "string", minLength: 6 },
  },
};

const merchantResetMobilePasswordResponseSchema = responseEnvelopeSchema({
  type: "object",
  properties: {
    customerId: { type: "string" },
    mobileAppUserId: { type: "string" },
    passwordResetAt: { type: "string", format: "date-time" },
  },
});

const merchantCustomerExportBodySchema: OpenAPIV3.SchemaObject = {
  type: "object",
  properties: {
    customerIds: {
      type: "array",
      items: { type: "string" },
    },
  },
};

const merchantCredentialImportBodySchema: OpenAPIV3.SchemaObject = {
  type: "object",
  required: ["files"],
  properties: {
    files: {
      type: "array",
      minItems: 1,
      items: {
        type: "object",
        required: ["name", "content"],
        properties: {
          name: { type: "string" },
          content: { type: "string" },
        },
      },
    },
  },
};

const merchantCredentialImportResponseSchema = responseEnvelopeSchema({
  type: "object",
  properties: {
    batchId: { type: "string" },
    importedCount: { type: "integer" },
    customers: {
      type: "array",
      items: merchantCustomerRowSchema,
    },
  },
});

const getDocumentationServerUrl = (request?: FastifyRequest) => {
  const configuredBaseUrl = process.env.PUBLIC_BASE_URL?.trim();
  if (configuredBaseUrl) {
    return configuredBaseUrl.replace(/\/+$/, "");
  }

  if (!request) {
    return "http://localhost:3001";
  }

  const forwardedProtoHeader = request.headers["x-forwarded-proto"];
  const forwardedHostHeader = request.headers["x-forwarded-host"];

  const protocol =
    (Array.isArray(forwardedProtoHeader)
      ? forwardedProtoHeader[0]
      : forwardedProtoHeader?.split(",")[0])?.trim() ||
    request.protocol ||
    "http";

  const host =
    (Array.isArray(forwardedHostHeader)
      ? forwardedHostHeader[0]
      : forwardedHostHeader?.split(",")[0])?.trim() ||
    request.headers.host?.trim();

  return host ? `${protocol}://${host}` : "http://localhost:3001";
};

const buildOnboardMerchantRequestBodySchema =
  (): OpenAPIV3.SchemaObject =>
    JSON.parse(JSON.stringify(onboardMerchantBodySchema)) as OpenAPIV3.SchemaObject;

const buildInternalApiDocument = (
  serverUrl = "http://localhost:3001",
): OpenAPIV3.Document => ({
  openapi: "3.0.3",
  info: {
    title: "Internal API",
    description: "Control Plane APIs",
    version: "0.1.0",
  },
  servers: [{ url: serverUrl }],
  tags: [{ name: "Internal", description: "Control Plane APIs" }],
  components: {
    securitySchemes: openApiSecuritySchemes,
  },
  paths: {
    "/internal/merchant": {
      get: {
        tags: ["Internal"],
        summary: "List onboarded merchants",
        description: "Returns saved merchant accounts and their stored onboarding configs.",
        security: [{ adminBearerAuth: [] }],
        responses: {
          200: {
            description: "Saved merchants returned",
            content: {
              "application/json": {
                schema: listMerchantsSuccessResponseSchema as unknown as OpenAPIV3.SchemaObject,
              },
            },
          },
          401: {
            description: "Invalid admin authorization",
          },
        },
      },
    },
    "/internal/merchant/{merchantId}": {
      get: {
        tags: ["Internal"],
        summary: "Get merchant detail",
        security: [{ adminBearerAuth: [] }],
        parameters: [
          {
            in: "path",
            name: "merchantId",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: {
          200: {
            description: "Merchant returned",
            content: {
              "application/json": {
                schema: merchantDetailSuccessResponseSchema as unknown as OpenAPIV3.SchemaObject,
              },
            },
          },
          401: {
            description: "Invalid admin authorization",
          },
          404: {
            description: "Merchant not found",
          },
        },
      },
      patch: {
        tags: ["Internal"],
        summary: "Update merchant",
        security: [{ adminBearerAuth: [] }],
        parameters: [
          {
            in: "path",
            name: "merchantId",
            required: true,
            schema: { type: "string" },
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: updateMerchantBodySchema as unknown as OpenAPIV3.SchemaObject,
            },
          },
        },
        responses: {
          200: {
            description: "Merchant updated",
            content: {
              "application/json": {
                schema: updateMerchantSuccessResponseSchema as unknown as OpenAPIV3.SchemaObject,
              },
            },
          },
          400: {
            description: "Invalid merchant update payload",
          },
          401: {
            description: "Invalid admin authorization",
          },
          404: {
            description: "Merchant not found",
          },
        },
      },
    },
    "/internal/merchant/{merchantId}/regenerate-api-key": {
      post: {
        tags: ["Internal"],
        summary: "Rotate merchant API key",
        security: [{ adminBearerAuth: [] }],
        parameters: [
          {
            in: "path",
            name: "merchantId",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: {
          200: {
            description: "Merchant API key rotated",
            content: {
              "application/json": {
                schema:
                  rotateMerchantApiKeySuccessResponseSchema as unknown as OpenAPIV3.SchemaObject,
              },
            },
          },
          401: {
            description: "Invalid admin authorization",
          },
          404: {
            description: "Merchant not found",
          },
        },
      },
    },
    "/internal/merchant/{merchantId}/employees": {
      get: {
        tags: ["Internal"],
        summary: "List merchant employees",
        security: [{ adminBearerAuth: [] }],
        parameters: [
          {
            in: "path",
            name: "merchantId",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: {
          200: {
            description: "Merchant employees returned",
            content: {
              "application/json": {
                schema:
                  listMerchantEmployeesSuccessResponseSchema as unknown as OpenAPIV3.SchemaObject,
              },
            },
          },
          401: {
            description: "Invalid admin authorization",
          },
          404: {
            description: "Merchant not found",
          },
        },
      },
      post: {
        tags: ["Internal"],
        summary: "Create merchant employee",
        security: [{ adminBearerAuth: [] }],
        parameters: [
          {
            in: "path",
            name: "merchantId",
            required: true,
            schema: { type: "string" },
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: createMerchantEmployeeBodySchema as unknown as OpenAPIV3.SchemaObject,
            },
          },
        },
        responses: {
          200: {
            description: "Merchant employee created",
            content: {
              "application/json": {
                schema:
                  createMerchantEmployeeSuccessResponseSchema as unknown as OpenAPIV3.SchemaObject,
              },
            },
          },
          400: {
            description: "Invalid merchant employee payload",
          },
          401: {
            description: "Invalid admin authorization",
          },
          404: {
            description: "Merchant not found",
          },
        },
      },
    },
    "/internal/merchant/{merchantId}/employees/{employeeId}": {
      get: {
        tags: ["Internal"],
        summary: "Get merchant employee detail",
        security: [{ adminBearerAuth: [] }],
        parameters: [
          {
            in: "path",
            name: "merchantId",
            required: true,
            schema: { type: "string" },
          },
          {
            in: "path",
            name: "employeeId",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: {
          200: {
            description: "Merchant employee returned",
            content: {
              "application/json": {
                schema:
                  merchantEmployeeDetailSuccessResponseSchema as unknown as OpenAPIV3.SchemaObject,
              },
            },
          },
          401: {
            description: "Invalid admin authorization",
          },
          404: {
            description: "Merchant employee not found",
          },
        },
      },
      patch: {
        tags: ["Internal"],
        summary: "Update merchant employee",
        security: [{ adminBearerAuth: [] }],
        parameters: [
          {
            in: "path",
            name: "merchantId",
            required: true,
            schema: { type: "string" },
          },
          {
            in: "path",
            name: "employeeId",
            required: true,
            schema: { type: "string" },
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: updateMerchantEmployeeBodySchema as unknown as OpenAPIV3.SchemaObject,
            },
          },
        },
        responses: {
          200: {
            description: "Merchant employee updated",
            content: {
              "application/json": {
                schema:
                  updateMerchantEmployeeSuccessResponseSchema as unknown as OpenAPIV3.SchemaObject,
              },
            },
          },
          400: {
            description: "Invalid merchant employee update payload",
          },
          401: {
            description: "Invalid admin authorization",
          },
          404: {
            description: "Merchant employee not found",
          },
        },
      },
      delete: {
        tags: ["Internal"],
        summary: "Delete merchant employee",
        security: [{ adminBearerAuth: [] }],
        parameters: [
          {
            in: "path",
            name: "merchantId",
            required: true,
            schema: { type: "string" },
          },
          {
            in: "path",
            name: "employeeId",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: {
          200: {
            description: "Merchant employee deleted",
            content: {
              "application/json": {
                schema:
                  merchantEmployeeStatusSuccessResponseSchema as unknown as OpenAPIV3.SchemaObject,
              },
            },
          },
          401: {
            description: "Invalid admin authorization",
          },
          404: {
            description: "Merchant employee not found",
          },
        },
      },
    },
    "/internal/merchant/{merchantId}/employees/{employeeId}/suspend": {
      post: {
        tags: ["Internal"],
        summary: "Suspend merchant employee",
        security: [{ adminBearerAuth: [] }],
        parameters: [
          {
            in: "path",
            name: "merchantId",
            required: true,
            schema: { type: "string" },
          },
          {
            in: "path",
            name: "employeeId",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: {
          200: {
            description: "Merchant employee suspended",
            content: {
              "application/json": {
                schema:
                  merchantEmployeeStatusSuccessResponseSchema as unknown as OpenAPIV3.SchemaObject,
              },
            },
          },
          401: {
            description: "Invalid admin authorization",
          },
          404: {
            description: "Merchant employee not found",
          },
        },
      },
    },
    "/internal/merchant/{merchantId}/employees/{employeeId}/activate": {
      post: {
        tags: ["Internal"],
        summary: "Activate merchant employee",
        security: [{ adminBearerAuth: [] }],
        parameters: [
          {
            in: "path",
            name: "merchantId",
            required: true,
            schema: { type: "string" },
          },
          {
            in: "path",
            name: "employeeId",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: {
          200: {
            description: "Merchant employee activated",
            content: {
              "application/json": {
                schema:
                  merchantEmployeeStatusSuccessResponseSchema as unknown as OpenAPIV3.SchemaObject,
              },
            },
          },
          401: {
            description: "Invalid admin authorization",
          },
          404: {
            description: "Merchant employee not found",
          },
        },
      },
    },
    "/internal/merchant/{merchantId}/employees/{employeeId}/reset-password": {
      post: {
        tags: ["Internal"],
        summary: "Reset merchant employee password",
        security: [{ adminBearerAuth: [] }],
        parameters: [
          {
            in: "path",
            name: "merchantId",
            required: true,
            schema: { type: "string" },
          },
          {
            in: "path",
            name: "employeeId",
            required: true,
            schema: { type: "string" },
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema:
                resetMerchantEmployeePasswordBodySchema as unknown as OpenAPIV3.SchemaObject,
            },
          },
        },
        responses: {
          200: {
            description: "Merchant employee password reset",
            content: {
              "application/json": {
                schema:
                  resetMerchantEmployeePasswordSuccessResponseSchema as unknown as OpenAPIV3.SchemaObject,
              },
            },
          },
          400: {
            description: "Invalid password reset payload",
          },
          401: {
            description: "Invalid admin authorization",
          },
          404: {
            description: "Merchant employee not found",
          },
        },
      },
    },
    "/internal/merchant/onboard-config": {
      post: {
        tags: ["Internal"],
        summary: "Onboard merchant from Loyalty Dapp config",
        description: "Creates or reuses a merchant identity from an uploaded onboarding config.",
        security: [{ adminBearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                ...buildOnboardMerchantRequestBodySchema(),
                example: onboardMerchantBodyExample,
              },
            },
          },
        },
        responses: {
          200: {
            description: "Merchant credentials returned",
            content: {
              "application/json": {
                schema: onboardMerchantSuccessResponseSchema as unknown as OpenAPIV3.SchemaObject,
              },
            },
          },
          400: {
            description: "Invalid merchant onboarding config",
          },
          401: {
            description: "Invalid admin authorization",
          },
        },
      },
    },
  },
});

const buildPublicApiDocument = (
  serverUrl = "http://localhost:3001",
): OpenAPIV3.Document => ({
  openapi: "3.0.3",
  info: {
    title: "Merchant API",
    description: "Public Execution APIs",
    version: "0.1.0",
  },
  servers: [{ url: serverUrl }],
  tags: [{ name: "Public", description: "Merchant Execution APIs" }],
  components: {
    securitySchemes: openApiSecuritySchemes,
  },
  paths: {
    "/api/v1/customers/register": {
      post: {
        tags: ["Public"],
        summary: "Register or resolve a merchant customer",
        description:
          "Authenticates a merchant by API key, upserts a merchant-scoped customer, and returns the canonical internal user id.",
        security: [{ merchantBearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema:
                registerMerchantCustomerBodySchema as unknown as OpenAPIV3.SchemaObject,
            },
          },
        },
        responses: {
          200: {
            description: "Merchant customer returned",
            content: {
              "application/json": {
                schema:
                  registerMerchantCustomerSuccessResponseSchema as unknown as OpenAPIV3.SchemaObject,
              },
            },
          },
          400: {
            description: "Invalid customer registration payload",
          },
          401: {
            description: "Invalid merchant API key",
          },
        },
      },
    },
    "/api/v1/merchant/auth/login": {
      post: {
        tags: ["Public"],
        summary: "Log in a merchant employee",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema:
                merchantRuntimeLoginBodySchema as unknown as OpenAPIV3.SchemaObject,
            },
          },
        },
        responses: {
          200: {
            description: "Merchant employee session created",
            content: {
              "application/json": {
                schema:
                  merchantRuntimeAuthSuccessResponseSchema as unknown as OpenAPIV3.SchemaObject,
              },
            },
          },
          400: {
            description: "Invalid merchant login payload",
          },
          401: {
            description: "Invalid merchant employee credentials",
          },
        },
      },
    },
    "/api/v1/merchant/auth/me": {
      get: {
        tags: ["Public"],
        summary: "Get authenticated merchant employee",
        security: [{ merchantEmployeeBearerAuth: [] }],
        parameters: [merchantRuntimeApiKeyHeaderParameter],
        responses: {
          200: {
            description: "Authenticated merchant employee returned",
            content: {
              "application/json": {
                schema:
                  merchantRuntimeMeResponseSchema as unknown as OpenAPIV3.SchemaObject,
              },
            },
          },
          401: {
            description: "Invalid merchant employee authorization",
          },
        },
      },
    },
    "/api/v1/merchant/auth/change-password": {
      post: {
        tags: ["Public"],
        summary: "Change merchant employee password",
        security: [{ merchantEmployeeBearerAuth: [] }],
        parameters: [merchantRuntimeApiKeyHeaderParameter],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema:
                merchantRuntimeChangePasswordBodySchema as unknown as OpenAPIV3.SchemaObject,
            },
          },
        },
        responses: {
          200: {
            description: "Merchant employee password changed",
            content: {
              "application/json": {
                schema:
                  merchantRuntimeChangePasswordResponseSchema as unknown as OpenAPIV3.SchemaObject,
              },
            },
          },
          400: {
            description: "Invalid merchant change password payload",
          },
          401: {
            description: "Invalid merchant employee authorization",
          },
        },
      },
    },
    "/api/v1/merchant/balance": {
      get: {
        tags: ["Public"],
        summary: "Get merchant wallet balance",
        security: [{ merchantEmployeeBearerAuth: [] }],
        parameters: [merchantRuntimeApiKeyHeaderParameter],
        responses: {
          200: {
            description: "Merchant wallet balance returned",
            content: {
              "application/json": {
                schema:
                  merchantBalanceResponseSchema as unknown as OpenAPIV3.SchemaObject,
              },
            },
          },
          401: {
            description: "Invalid merchant employee authorization",
          },
          502: {
            description: "Unable to fetch merchant balance from Stellar",
          },
        },
      },
    },
    "/api/v1/merchant/products": {
      get: {
        tags: ["Public"],
        summary: "List merchant products",
        security: [{ merchantEmployeeBearerAuth: [] }],
        parameters: [
          merchantRuntimeApiKeyHeaderParameter,
          {
            in: "query",
            name: "status",
            required: false,
            schema: { type: "string", enum: ["ACTIVE", "INACTIVE", "DELETED"] },
          },
          {
            in: "query",
            name: "productType",
            required: false,
            schema: { type: "string", enum: ["STANDARD", "LOYALTY_CARD"] },
          },
          {
            in: "query",
            name: "search",
            required: false,
            schema: { type: "string" },
          },
        ],
        responses: {
          200: {
            description: "Merchant products returned",
            content: {
              "application/json": {
                schema: merchantListProductsResponseSchema,
              },
            },
          },
          401: { description: "Invalid merchant employee authorization" },
        },
      },
      post: {
        tags: ["Public"],
        summary: "Create merchant product",
        security: [{ merchantEmployeeBearerAuth: [] }],
        parameters: [merchantRuntimeApiKeyHeaderParameter],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: merchantCreateProductBodySchema,
            },
          },
        },
        responses: {
          200: {
            description: "Merchant product created",
            content: {
              "application/json": {
                schema: responseEnvelopeSchema(productSchema),
              },
            },
          },
          400: { description: "Invalid product payload" },
          401: { description: "Invalid merchant employee authorization" },
        },
      },
    },
    "/api/v1/merchant/products/export": {
      get: {
        tags: ["Public"],
        summary: "Export merchant products as CSV",
        security: [{ merchantEmployeeBearerAuth: [] }],
        parameters: [merchantRuntimeApiKeyHeaderParameter],
        responses: {
          200: {
            description: "Merchant products exported as CSV",
            content: {
              "text/csv": {
                schema: {
                  type: "string",
                },
              },
            },
          },
          401: { description: "Invalid merchant employee authorization" },
        },
      },
    },
    "/api/v1/merchant/products/import": {
      post: {
        tags: ["Public"],
        summary: "Import merchant products from CSV",
        security: [{ merchantEmployeeBearerAuth: [] }],
        parameters: [merchantRuntimeApiKeyHeaderParameter],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: merchantProductImportBodySchema,
            },
          },
        },
        responses: {
          200: {
            description: "Product batch validated or imported",
            content: {
              "application/json": {
                schema: merchantProductImportResponseSchema,
              },
            },
          },
          400: { description: "Invalid product import payload" },
          401: { description: "Invalid merchant employee authorization" },
        },
      },
    },
    "/api/v1/merchant/products/{productId}": {
      get: {
        tags: ["Public"],
        summary: "Get merchant product detail",
        security: [{ merchantEmployeeBearerAuth: [] }],
        parameters: [
          merchantRuntimeApiKeyHeaderParameter,
          {
            in: "path",
            name: "productId",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: {
          200: {
            description: "Merchant product returned",
            content: {
              "application/json": {
                schema: responseEnvelopeSchema(productSchema),
              },
            },
          },
          401: { description: "Invalid merchant employee authorization" },
          404: { description: "Product not found" },
        },
      },
      put: {
        tags: ["Public"],
        summary: "Update merchant product",
        security: [{ merchantEmployeeBearerAuth: [] }],
        parameters: [
          merchantRuntimeApiKeyHeaderParameter,
          {
            in: "path",
            name: "productId",
            required: true,
            schema: { type: "string" },
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                ...merchantCreateProductBodySchema,
                required: [],
              },
            },
          },
        },
        responses: {
          200: {
            description: "Merchant product updated",
            content: {
              "application/json": {
                schema: responseEnvelopeSchema(productSchema),
              },
            },
          },
          400: { description: "Invalid product update payload" },
          401: { description: "Invalid merchant employee authorization" },
          404: { description: "Product not found" },
        },
      },
      delete: {
        tags: ["Public"],
        summary: "Delete merchant product",
        security: [{ merchantEmployeeBearerAuth: [] }],
        parameters: [
          merchantRuntimeApiKeyHeaderParameter,
          {
            in: "path",
            name: "productId",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: {
          200: {
            description: "Merchant product deleted",
            content: {
              "application/json": {
                schema: responseEnvelopeSchema({
                  type: "object",
                  properties: {
                    id: { type: "string" },
                    deleted: { type: "boolean" },
                  },
                }),
              },
            },
          },
          401: { description: "Invalid merchant employee authorization" },
          404: { description: "Product not found" },
        },
      },
    },
    "/api/v1/mobile/products": {
      get: {
        tags: ["Public"],
        summary: "List active mobile products",
        security: [{ merchantBearerAuth: [] }],
        parameters: [
          mobileMerchantApiKeyHeaderParameter,
          {
            in: "query",
            name: "search",
            required: false,
            schema: { type: "string" },
          },
        ],
        responses: {
          200: {
            description: "Active mobile products returned",
            content: {
              "application/json": {
                schema: mobileListProductsResponseSchema,
              },
            },
          },
          401: { description: "Invalid mobile user authorization or merchant API key" },
        },
      },
    },
    "/api/v1/mobile/products/{productId}": {
      get: {
        tags: ["Public"],
        summary: "Get mobile product detail",
        parameters: [
          mobileMerchantApiKeyHeaderParameter,
          {
            in: "path",
            name: "productId",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: {
          200: {
            description: "Mobile product returned",
            content: {
              "application/json": {
                schema: responseEnvelopeSchema(mobileProductSchema),
              },
            },
          },
          401: { description: "Invalid mobile user authorization or merchant API key" },
          404: { description: "Product not found" },
        },
      },
    },
    "/api/v1/mobile/orders": {
      post: {
        tags: ["Public"],
        summary: "Create mobile order from local cart checkout",
        parameters: [mobileMerchantApiKeyHeaderParameter],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: mobileCreateOrderBodySchema,
            },
          },
        },
        responses: {
          200: {
            description: "Mobile order created",
            content: {
              "application/json": {
                schema: responseEnvelopeSchema(orderSummarySchema),
              },
            },
          },
          400: { description: "Invalid order payload" },
          401: { description: "Invalid mobile user authorization or merchant API key" },
          404: { description: "Merchant customer or product not found" },
          409: { description: "Product is not available for checkout" },
        },
      },
      get: {
        tags: ["Public"],
        summary: "List customer mobile orders",
        parameters: [
          mobileMerchantApiKeyHeaderParameter,
          {
            in: "query",
            name: "status",
            required: false,
            schema: { type: "string", enum: ["PENDING", "DELIVERED", "CANCELLED"] },
          },
        ],
        responses: {
          200: {
            description: "Customer orders returned",
            content: {
              "application/json": {
                schema: mobileOrdersListResponseSchema,
              },
            },
          },
          401: { description: "Invalid mobile user authorization or merchant API key" },
        },
      },
    },
    "/api/v1/mobile/orders/{orderId}": {
      get: {
        tags: ["Public"],
        summary: "Get customer mobile order detail",
        parameters: [
          mobileMerchantApiKeyHeaderParameter,
          {
            in: "path",
            name: "orderId",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: {
          200: {
            description: "Customer order detail returned",
            content: {
              "application/json": {
                schema: mobileOrderDetailResponseSchema,
              },
            },
          },
          401: { description: "Invalid mobile user authorization or merchant API key" },
          404: { description: "Order not found" },
        },
      },
    },
    "/api/v1/merchant/orders": {
      get: {
        tags: ["Public"],
        summary: "List merchant orders",
        security: [{ merchantEmployeeBearerAuth: [] }],
        parameters: [
          merchantRuntimeApiKeyHeaderParameter,
          {
            in: "query",
            name: "status",
            required: false,
            schema: { type: "string", enum: ["PENDING", "DELIVERED", "CANCELLED"] },
          },
        ],
        responses: {
          200: {
            description: "Merchant orders returned",
            content: {
              "application/json": {
                schema: merchantOrdersListResponseSchema,
              },
            },
          },
          401: { description: "Invalid merchant employee authorization" },
        },
      },
    },
    "/api/v1/merchant/orders/{orderId}": {
      get: {
        tags: ["Public"],
        summary: "Get merchant order detail",
        security: [{ merchantEmployeeBearerAuth: [] }],
        parameters: [
          merchantRuntimeApiKeyHeaderParameter,
          {
            in: "path",
            name: "orderId",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: {
          200: {
            description: "Merchant order detail returned",
            content: {
              "application/json": {
                schema: merchantOrderDetailResponseSchema,
              },
            },
          },
          401: { description: "Invalid merchant employee authorization" },
          404: { description: "Order not found" },
        },
      },
    },
    "/api/v1/merchant/orders/{orderId}/status": {
      put: {
        tags: ["Public"],
        summary: "Update merchant order status",
        security: [{ merchantEmployeeBearerAuth: [] }],
        parameters: [
          merchantRuntimeApiKeyHeaderParameter,
          {
            in: "path",
            name: "orderId",
            required: true,
            schema: { type: "string" },
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: merchantOrderStatusUpdateBodySchema,
            },
          },
        },
        responses: {
          200: {
            description: "Merchant order status updated",
            content: {
              "application/json": {
                schema: merchantOrderStatusUpdateResponseSchema,
              },
            },
          },
          400: { description: "Invalid status payload" },
          401: { description: "Invalid merchant employee authorization" },
          404: { description: "Order not found" },
          409: { description: "Invalid status transition" },
        },
      },
    },
    "/api/v1/merchant/customers": {
      get: {
        tags: ["Public"],
        summary: "List merchant customers",
        security: [{ merchantEmployeeBearerAuth: [] }],
        parameters: [
          merchantRuntimeApiKeyHeaderParameter,
          {
            in: "query",
            name: "search",
            required: false,
            schema: { type: "string" },
          },
        ],
        responses: {
          200: {
            description: "Merchant customers returned",
            content: {
              "application/json": {
                schema: merchantCustomersListResponseSchema,
              },
            },
          },
          401: { description: "Invalid merchant employee authorization" },
        },
      },
      post: {
        tags: ["Public"],
        summary: "Create merchant customer",
        security: [{ merchantEmployeeBearerAuth: [] }],
        parameters: [merchantRuntimeApiKeyHeaderParameter],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: merchantCreateCustomerBodySchema,
            },
          },
        },
        responses: {
          200: {
            description: "Merchant customer created",
            content: {
              "application/json": {
                schema: responseEnvelopeSchema(merchantCustomerRowSchema),
              },
            },
          },
          400: { description: "Invalid customer payload" },
          401: { description: "Invalid merchant employee authorization" },
        },
      },
    },
    "/api/v1/merchant/customers/{customerId}": {
      patch: {
        tags: ["Public"],
        summary: "Update merchant customer",
        security: [{ merchantEmployeeBearerAuth: [] }],
        parameters: [
          merchantRuntimeApiKeyHeaderParameter,
          {
            in: "path",
            name: "customerId",
            required: true,
            schema: { type: "string" },
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: merchantCustomerMutationBodySchema,
            },
          },
        },
        responses: {
          200: {
            description: "Merchant customer updated",
            content: {
              "application/json": {
                schema: responseEnvelopeSchema(merchantCustomerRowSchema),
              },
            },
          },
          400: { description: "Invalid customer update payload" },
          401: { description: "Invalid merchant employee authorization" },
          404: { description: "Merchant customer not found" },
        },
      },
      delete: {
        tags: ["Public"],
        summary: "Delete merchant customer",
        security: [{ merchantEmployeeBearerAuth: [] }],
        parameters: [
          merchantRuntimeApiKeyHeaderParameter,
          {
            in: "path",
            name: "customerId",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: {
          200: {
            description: "Merchant customer deleted",
            content: {
              "application/json": {
                schema: responseEnvelopeSchema(merchantCustomerRowSchema),
              },
            },
          },
          401: { description: "Invalid merchant employee authorization" },
          404: { description: "Merchant customer not found" },
        },
      },
    },
    "/api/v1/merchant/customers/{customerId}/reset-mobile-password": {
      post: {
        tags: ["Public"],
        summary: "Reset merchant customer mobile password",
        security: [{ merchantEmployeeBearerAuth: [] }],
        parameters: [
          merchantRuntimeApiKeyHeaderParameter,
          {
            in: "path",
            name: "customerId",
            required: true,
            schema: { type: "string" },
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: merchantResetMobilePasswordBodySchema,
            },
          },
        },
        responses: {
          200: {
            description: "Merchant customer mobile password reset",
            content: {
              "application/json": {
                schema: merchantResetMobilePasswordResponseSchema,
              },
            },
          },
          400: { description: "Invalid mobile password reset request" },
          401: { description: "Invalid merchant employee authorization" },
          404: { description: "Merchant customer not found" },
        },
      },
    },
    "/api/v1/merchant/customers/export": {
      post: {
        tags: ["Public"],
        summary: "Export merchant customers",
        security: [{ merchantEmployeeBearerAuth: [] }],
        parameters: [merchantRuntimeApiKeyHeaderParameter],
        requestBody: {
          required: false,
          content: {
            "application/json": {
              schema: merchantCustomerExportBodySchema,
            },
          },
        },
        responses: {
          200: {
            description: "Merchant customers exported",
            content: {
              "text/csv": {
                schema: {
                  type: "string",
                },
              },
            },
          },
          400: { description: "Invalid customer export request" },
          401: { description: "Invalid merchant employee authorization" },
        },
      },
    },
    "/api/v1/merchant/customers/credentials/import": {
      post: {
        tags: ["Public"],
        summary: "Import merchant customer credentials",
        security: [{ merchantEmployeeBearerAuth: [] }],
        parameters: [merchantRuntimeApiKeyHeaderParameter],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: merchantCredentialImportBodySchema,
            },
          },
        },
        responses: {
          200: {
            description: "Merchant customer credentials imported",
            content: {
              "application/json": {
                schema: merchantCredentialImportResponseSchema,
              },
            },
          },
          400: { description: "Invalid customer credential import request" },
          401: { description: "Invalid merchant employee authorization" },
        },
      },
    },
    "/api/v1/SignUp": {
      post: {
        tags: ["Public"],
        summary: "Register a mobile app user",
        description: "Creates a customer-mobile user account using the legacy mobile app contract.",
        parameters: [mobileMerchantApiKeyHeaderParameter],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: mobileRegisterBodySchema,
            },
          },
        },
        responses: {
          200: {
            description: "Mobile user registered",
            content: {
              "application/json": {
                schema: mobileRegisterResponseSchema,
              },
            },
          },
          400: {
            description: "Invalid registration payload",
            content: {
              "application/json": {
                schema: mobileErrorResponseSchema,
              },
            },
          },
          409: {
            description: "Phone number already registered",
            content: {
              "application/json": {
                schema: mobileErrorResponseSchema,
              },
            },
          },
          401: {
            description: "Invalid or missing merchant API key",
            content: {
              "application/json": {
                schema: mobileErrorResponseSchema,
              },
            },
          },
        },
      },
    },
    "/api/v1/signin": {
      post: {
        tags: ["Public"],
        summary: "Log in a mobile app user",
        description: "Authenticates a customer-mobile user using the legacy mobile app contract.",
        parameters: [mobileMerchantApiKeyHeaderParameter],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: mobileLoginBodySchema,
            },
          },
        },
        responses: {
          200: {
            description: "Mobile user session created",
            content: {
              "application/json": {
                schema: mobileLoginResponseSchema,
              },
            },
          },
          400: {
            description: "Invalid login payload",
            content: {
              "application/json": {
                schema: mobileErrorResponseSchema,
              },
            },
          },
          401: {
            description: "Invalid mobile user credentials or missing merchant API key",
            content: {
              "application/json": {
                schema: mobileErrorResponseSchema,
              },
            },
          },
        },
      },
    },
    "/api/v1/employees/register": {
      post: {
        tags: ["Public"],
        summary: "Register or resolve a merchant employee",
        description:
          "Authenticates a merchant by API key, upserts a merchant-scoped employee, and returns the canonical internal employee id.",
        security: [{ merchantBearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema:
                registerMerchantEmployeeBodySchema as unknown as OpenAPIV3.SchemaObject,
            },
          },
        },
        responses: {
          200: {
            description: "Merchant employee returned",
            content: {
              "application/json": {
                schema:
                  registerMerchantEmployeeSuccessResponseSchema as unknown as OpenAPIV3.SchemaObject,
              },
            },
          },
          400: {
            description: "Invalid employee registration payload",
          },
          401: {
            description: "Invalid merchant API key",
          },
        },
      },
    },
  },
});

const renderSwaggerHtml = (title: string, specification: OpenAPIV3.Document) => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${title}</title>
    <link rel="stylesheet" href="/docs/assets/static/swagger-ui.css" />
    <style>
      html, body, #swagger-ui {
        height: 100%;
        margin: 0;
      }

      body {
        background: #faf7f0;
      }
    </style>
  </head>
  <body>
    <div id="swagger-ui"></div>
    <script src="/docs/assets/static/swagger-ui-bundle.js"></script>
    <script src="/docs/assets/static/swagger-ui-standalone-preset.js"></script>
    <script>
      window.ui = SwaggerUIBundle({
        spec: ${JSON.stringify(specification)},
        dom_id: '#swagger-ui',
        deepLinking: true,
        docExpansion: 'list',
        presets: [SwaggerUIBundle.presets.apis, SwaggerUIStandalonePreset],
        layout: 'StandaloneLayout'
      });
    </script>
  </body>
</html>`;

const registerDocumentationRoutes = (app: FastifyInstance) => {
  app.get(
    "/docs/internal",
    {
      schema: { hide: true },
      preHandler: assertAdminDocsAccess,
    },
    async (request, reply) =>
      reply
        .type("text/html; charset=utf-8")
        .send(
          renderSwaggerHtml(
            "Internal API",
            buildInternalApiDocument(getDocumentationServerUrl(request)),
          ),
        ),
  );

  app.get(
    "/docs/internal/json",
    {
      schema: { hide: true },
      preHandler: assertAdminDocsAccess,
    },
    async (request) =>
      buildInternalApiDocument(getDocumentationServerUrl(request)),
  );

  app.get(
    "/docs/api",
    {
      schema: { hide: true },
    },
    async (request, reply) =>
      reply
        .type("text/html; charset=utf-8")
        .send(
          renderSwaggerHtml(
            "Merchant API",
            buildPublicApiDocument(getDocumentationServerUrl(request)),
          ),
        ),
  );

  app.get(
    "/docs/api/json",
    {
      schema: { hide: true },
    },
    async (request) => buildPublicApiDocument(getDocumentationServerUrl(request)),
  );
};

export const buildServer = () => {
  const app = Fastify({
    logger: true,
  });

  applyCors(app);

  app.register(swagger, {
    openapi: {
      openapi: "3.0.3",
      info: {
        title: "LoyaltyApp API",
        description: "API-only refactored backend for LoyaltyApp",
        version: "0.1.0",
      },
      servers: [{ url: "http://localhost:3001" }],
      components: {
        securitySchemes: openApiSecuritySchemes,
      },
    },
  });

  app.register(swaggerUi, {
    routePrefix: "/docs/assets",
    uiConfig: {
      docExpansion: "list",
      deepLinking: true,
    },
  });

  registerErrorHandler(app);
  registerMerchantInternalRoutes(app);
  registerMerchantRuntimeAuthRoutes(app);
  registerMobileAuthRoutes(app);
  registerMobileProductRoutes(app);
  registerMobileOrderRoutes(app);
  registerMobileWalletRoutes(app);
  registerMerchantBalanceRoutes(app);
  registerMerchantProductRoutes(app);
  registerMerchantOrderRoutes(app);
  registerMerchantPublicRoutes(app);
  registerMerchantCustomerRuntimeRoutes(app);
  registerDocumentationRoutes(app);

  app.get(
    "/health",
    {
      schema: {
        tags: ["system"],
        summary: "Health check",
        response: {
          200: {
            type: "object",
            properties: {
              success: { type: "boolean" },
              data: {
                type: "object",
                properties: {
                  status: { type: "string" },
                },
              },
            },
          },
        },
      },
    },
    async () => {
      return ok({ status: "ok" });
    },
  );

  return app;
};

const start = async () => {
  const app = buildServer();
  try {
    await app.listen({ port: 3001, host: "0.0.0.0" });
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
};

const entryFilePath = process.argv[1];

if (entryFilePath && import.meta.url === pathToFileURL(entryFilePath).href) {
  start();
}

