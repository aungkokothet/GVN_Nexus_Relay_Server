import type { FastifyInstance } from "fastify";
import { ZodError } from "zod";
import {
  parseRegisterMerchantCustomerInput,
  RegisterMerchantCustomer,
} from "../../../../../application/merchant/register-customer.js";
import {
  parseRegisterMerchantEmployeeInput,
  RegisterMerchantEmployee,
} from "../../../../../application/merchant/register-employee.js";
import { AppError } from "../../../../../core/errors.js";
import { PrismaMerchantCustomerRepository } from "../../../../../infrastructure/persistence/prisma/merchant-customer-prisma-repository.js";
import { PrismaMerchantEmployeeRepository } from "../../../../../infrastructure/persistence/prisma/merchant-employee-prisma-repository.js";
import { PrismaWalletLookup } from "../../../../../infrastructure/persistence/prisma/wallet-prisma-lookup.js";
import { authenticateMerchant } from "../merchant-auth.js";

export const registerMerchantCustomerBodySchema = {
  type: "object",
  required: ["externalCustomerId"],
  properties: {
    externalCustomerId: { type: "string" },
    displayName: { type: "string", nullable: true },
    phoneNumber: { type: "string", nullable: true },
    email: { type: "string", format: "email", nullable: true },
    metadata: {
      type: "object",
      nullable: true,
      additionalProperties: true,
    },
  },
  additionalProperties: false,
} as const;

export const registerMerchantEmployeeBodySchema = {
  type: "object",
  required: ["externalEmployeeId"],
  properties: {
    externalEmployeeId: { type: "string" },
    role: {
      type: "string",
      enum: ["OWNER", "ADMIN", "MANAGER", "CASHIER", "STAFF"],
      default: "STAFF",
    },
    displayName: { type: "string", nullable: true },
    phoneNumber: { type: "string", nullable: true },
    email: { type: "string", format: "email", nullable: true },
    metadata: {
      type: "object",
      nullable: true,
      additionalProperties: true,
    },
  },
  additionalProperties: false,
} as const;

export const registerMerchantCustomerSuccessResponseSchema = {
  type: "object",
  required: ["success", "data"],
  properties: {
    success: { type: "boolean" },
    data: {
      type: "object",
      required: [
        "customerId",
        "merchantId",
        "externalCustomerId",
        "internalUserId",
        "status",
        "displayName",
        "phoneNumber",
        "email",
        "wallet",
      ],
      properties: {
        customerId: { type: "string" },
        merchantId: { type: "string" },
        externalCustomerId: { type: "string" },
        internalUserId: { type: "string" },
        status: { type: "string" },
        displayName: { type: "string", nullable: true },
        phoneNumber: { type: "string", nullable: true },
        email: { type: "string", nullable: true },
        wallet: {
          type: "object",
          required: ["exists", "walletId", "publicKey", "status", "network"],
          properties: {
            exists: { type: "boolean" },
            walletId: { type: "string", nullable: true },
            publicKey: { type: "string", nullable: true },
            status: { type: "string", nullable: true },
            network: { type: "string", nullable: true },
          },
        },
      },
    },
  },
} as const;

export const registerMerchantEmployeeSuccessResponseSchema = {
  type: "object",
  required: ["success", "data"],
  properties: {
    success: { type: "boolean" },
    data: {
      type: "object",
      required: [
        "employeeId",
        "merchantId",
        "externalEmployeeId",
        "internalEmployeeId",
        "role",
        "status",
        "displayName",
        "phoneNumber",
        "email",
      ],
      properties: {
        employeeId: { type: "string" },
        merchantId: { type: "string" },
        externalEmployeeId: { type: "string" },
        internalEmployeeId: { type: "string" },
        role: { type: "string" },
        status: { type: "string" },
        displayName: { type: "string", nullable: true },
        phoneNumber: { type: "string", nullable: true },
        email: { type: "string", nullable: true },
      },
    },
  },
} as const;

export const registerMerchantPublicRoutes = (app: FastifyInstance) => {
  const registerCustomer = new RegisterMerchantCustomer(
    new PrismaMerchantCustomerRepository(),
    new PrismaWalletLookup(),
  );
  const registerEmployee = new RegisterMerchantEmployee(
    new PrismaMerchantEmployeeRepository(),
  );

  app.post(
    "/api/v1/customers/register",
    {
      schema: {
        tags: ["Public"],
        summary: "Register or resolve a merchant customer",
        description:
          "Authenticates a merchant by API key, upserts a merchant-scoped customer, and returns the canonical internal user id.",
        security: [{ merchantBearerAuth: [] }],
        body: registerMerchantCustomerBodySchema,
        response: {
          200: registerMerchantCustomerSuccessResponseSchema,
        },
      },
    },
    async (request) => {
      try {
        const merchant = await authenticateMerchant(request);
        const input = parseRegisterMerchantCustomerInput(request.body);
        return registerCustomer.execute(merchant, input);
      } catch (error) {
        if (error instanceof ZodError) {
          throw new AppError({
            code: "VALIDATION_ERROR",
            message: "Invalid customer registration payload",
            statusCode: 400,
            details: error.issues,
          });
        }

        throw error;
      }
    },
  );

  app.post(
    "/api/v1/employees/register",
    {
      schema: {
        tags: ["Public"],
        summary: "Register or resolve a merchant employee",
        description:
          "Authenticates a merchant by API key, upserts a merchant-scoped employee, and returns the canonical internal employee id.",
        security: [{ merchantBearerAuth: [] }],
        body: registerMerchantEmployeeBodySchema,
        response: {
          200: registerMerchantEmployeeSuccessResponseSchema,
        },
      },
    },
    async (request) => {
      try {
        const merchant = await authenticateMerchant(request);
        const input = parseRegisterMerchantEmployeeInput(request.body);
        return registerEmployee.execute(merchant, input);
      } catch (error) {
        if (error instanceof ZodError) {
          throw new AppError({
            code: "VALIDATION_ERROR",
            message: "Invalid employee registration payload",
            statusCode: 400,
            details: error.issues,
          });
        }

        throw error;
      }
    },
  );
};
