import type { FastifyInstance } from "fastify";
import { ZodError, z } from "zod";
import { GetMerchantDetail } from "../../../../../application/merchant/get-merchant-detail.js";
import { ListMerchants } from "../../../../../application/merchant/list-merchants.js";
import { ListMerchantEmployees } from "../../../../../application/merchant/list-merchant-employees.js";
import {
  OnboardMerchantFromConfig,
  parseMerchantOnboardingConfig,
} from "../../../../../application/merchant/onboard-merchant-from-config.js";
import { RotateMerchantApiKey } from "../../../../../application/merchant/rotate-merchant-api-key.js";
import { UpdateMerchant, parseUpdateMerchantInput } from "../../../../../application/merchant/update-merchant.js";
import {
  CreateMerchantEmployee,
  parseCreateMerchantEmployeeInput,
} from "../../../../../application/merchant/create-merchant-employee.js";
import { GetMerchantEmployeeDetail } from "../../../../../application/merchant/get-merchant-employee-detail.js";
import {
  UpdateMerchantEmployee,
  parseUpdateMerchantEmployeeInput,
} from "../../../../../application/merchant/update-merchant-employee.js";
import {
  parseSetMerchantEmployeeStatusInput,
  SetMerchantEmployeeStatus,
} from "../../../../../application/merchant/set-merchant-employee-status.js";
import {
  parseResetMerchantEmployeePasswordInput,
  ResetMerchantEmployeePassword,
} from "../../../../../application/merchant/reset-merchant-employee-password.js";
import { AppError } from "../../../../../core/errors.js";
import { PrismaMerchantEmployeeCredentialRepository } from "../../../../../infrastructure/persistence/prisma/merchant-employee-credential-prisma-repository.js";
import { PrismaMerchantEmployeeRepository } from "../../../../../infrastructure/persistence/prisma/merchant-employee-prisma-repository.js";
import { PrismaMerchantRepository } from "../../../../../infrastructure/persistence/prisma/merchant-prisma-repository.js";
import { assertAdminRequest } from "../admin-auth.js";

const merchantParamsSchema = z.object({ merchantId: z.string().min(1) });
const employeeParamsSchema = z.object({
  merchantId: z.string().min(1),
  employeeId: z.string().min(1),
});

export const onboardMerchantBodyExample = {
  businessProfile: {
    merchantName: "Ko Minn",
  },
  loyaltyProgram: {
    pointName: "FTLP26Mar26",
    assetCode: "FTLP26Mar26",
    totalSupply: 1000000,
  },
  systemAccounts: {
    issuer: {
      publicKey: "GDCNAPPUER225QSWI3YNTC632TAX6CXKMHLBPP7OP75JMARX4HZLZEIV",
      encryptedSeed:
        "idQGEeeL5IW/MDVBq8qEQAjszZJ4eklTLrthDsBndVkME9KNGR09syKip2liBlXVFCL3esp1reNhQWK+u2MWzKPj6u/2obZ8",
      encryption: {
        method: "aes-256-gcm",
        kdf: "scrypt",
        salt: "3dEVbwmxFNEXbSS9g8Ts4A==",
        iv: "hcg9HXTuPXKnIiy7",
        version: 1,
      },
    },
    distributor: {
      publicKey: "GCEDQK727DLJJO6AW3UAYVTLZC55QN4UT4KYJ6R5JARVRGAOAPZ26S5B",
      encryptedSeed:
        "4qYQzly07GNNhnv034RKqDx5KEEalNWg6e2FZX5XCmusSyH4AwklFzJDuUXxyiBnI9Q6fIZr79+2eOXuAh0ZpDGvQX0nl+N4",
      encryption: {
        method: "aes-256-gcm",
        kdf: "scrypt",
        salt: "mmnFDu2ajkf/Our7qcV17A==",
        iv: "R/AktHj4zzmKngL8",
        version: 1,
      },
    },
  },
  network: {
    networkName: "Mainnet",
    horizonUrl: "https://xlm.nownodes.io",
    nownodeApiKey: "a5799d3e-00ea-48a4-a5ff-1f12888077f3",
  },
  importSource: "Local Utilities",
  packageVersion: "1.0.0",
} as const;

export const onboardMerchantBodySchema = {
  type: "object",
  required: [
    "businessProfile",
    "loyaltyProgram",
    "systemAccounts",
    "network",
    "importSource",
    "packageVersion",
  ],
  properties: {
    businessProfile: {
      type: "object",
      required: ["merchantName"],
      properties: {
        merchantName: { type: "string" },
      },
      additionalProperties: false,
    },
    loyaltyProgram: {
      type: "object",
      required: ["pointName", "assetCode", "totalSupply"],
      properties: {
        pointName: { type: "string" },
        assetCode: { type: "string" },
        totalSupply: { type: "number" },
      },
      additionalProperties: false,
    },
    systemAccounts: {
      type: "object",
      required: ["issuer", "distributor"],
      properties: {
        issuer: {
          type: "object",
          required: ["publicKey", "encryptedSeed", "encryption"],
          properties: {
            publicKey: { type: "string" },
            encryptedSeed: { type: "string" },
            encryption: {
              type: "object",
              required: ["method", "kdf", "salt", "iv", "version"],
              properties: {
                method: { type: "string" },
                kdf: { type: "string" },
                salt: { type: "string" },
                iv: { type: "string" },
                version: { type: "integer" },
              },
              additionalProperties: false,
            },
          },
          additionalProperties: false,
        },
        distributor: {
          type: "object",
          required: ["publicKey", "encryptedSeed", "encryption"],
          properties: {
            publicKey: { type: "string" },
            encryptedSeed: { type: "string" },
            encryption: {
              type: "object",
              required: ["method", "kdf", "salt", "iv", "version"],
              properties: {
                method: { type: "string" },
                kdf: { type: "string" },
                salt: { type: "string" },
                iv: { type: "string" },
                version: { type: "integer" },
              },
              additionalProperties: false,
            },
          },
          additionalProperties: false,
        },
      },
      additionalProperties: false,
    },
    network: {
      type: "object",
      required: ["networkName", "horizonUrl", "nownodeApiKey"],
      properties: {
        networkName: { type: "string" },
        horizonUrl: { type: "string", format: "uri" },
        nownodeApiKey: { type: "string" },
      },
      additionalProperties: false,
    },
    importSource: { type: "string" },
    packageVersion: { type: "string" },
  },
  additionalProperties: false,
} as const;

const merchantParamsJsonSchema = {
  type: "object",
  required: ["merchantId"],
  properties: {
    merchantId: { type: "string" },
  },
} as const;

const employeeParamsJsonSchema = {
  type: "object",
  required: ["merchantId", "employeeId"],
  properties: {
    merchantId: { type: "string" },
    employeeId: { type: "string" },
  },
} as const;

const merchantBaseSchema = {
  type: "object",
  required: [
    "merchantId",
    "name",
    "apiKey",
    "assetCode",
    "network",
    "status",
    "notes",
    "createdAt",
    "updatedAt",
  ],
  properties: {
    merchantId: { type: "string" },
    name: { type: "string" },
    apiKey: { type: "string" },
    assetCode: { type: "string" },
    network: { type: "string" },
    status: { type: "string" },
    notes: { type: "string", nullable: true },
    createdAt: { type: "string", format: "date-time" },
    updatedAt: { type: "string", format: "date-time" },
  },
} as const;

const merchantEmployeeBaseSchema = {
  type: "object",
  required: [
    "employeeId",
    "merchantId",
    "externalEmployeeId",
    "internalEmployeeId",
    "displayName",
    "phoneNumber",
    "email",
    "role",
    "status",
  ],
  properties: {
    employeeId: { type: "string" },
    merchantId: { type: "string" },
    externalEmployeeId: { type: "string" },
    internalEmployeeId: { type: "string" },
    displayName: { type: "string", nullable: true },
    phoneNumber: { type: "string", nullable: true },
    email: { type: "string", nullable: true },
    role: { type: "string" },
    status: { type: "string" },
  },
} as const;

export const onboardMerchantSuccessResponseSchema = {
  type: "object",
  properties: {
    success: { type: "boolean" },
    data: {
      type: "object",
      properties: {
        merchantId: { type: "string" },
        apiKey: { type: "string" },
      },
      required: ["merchantId", "apiKey"],
    },
  },
  required: ["success", "data"],
} as const;

export const listMerchantsSuccessResponseSchema = {
  type: "object",
  properties: {
    success: { type: "boolean" },
    data: {
      type: "object",
      properties: {
        merchants: {
          type: "array",
          items: {
            type: "object",
            required: [
              "merchantId",
              "name",
              "apiKey",
              "assetCode",
              "network",
              "status",
              "notes",
              "createdAt",
              "updatedAt",
              "config",
            ],
            properties: {
              merchantId: { type: "string" },
              name: { type: "string" },
              apiKey: { type: "string" },
              assetCode: { type: "string" },
              network: { type: "string" },
              status: { type: "string" },
              notes: { type: "string", nullable: true },
              createdAt: { type: "string", format: "date-time" },
              updatedAt: { type: "string", format: "date-time" },
              config: { type: "object", additionalProperties: true },
            },
          },
        },
      },
      required: ["merchants"],
    },
  },
  required: ["success", "data"],
} as const;

export const merchantDetailSuccessResponseSchema = {
  type: "object",
  required: ["success", "data"],
  properties: {
    success: { type: "boolean" },
    data: merchantBaseSchema,
  },
} as const;

export const updateMerchantBodySchema = {
  type: "object",
  properties: {
    name: { type: "string" },
    status: { type: "string", enum: ["CREATED", "ACTIVE", "SUSPENDED", "DELETED"] },
    notes: { type: "string", nullable: true },
  },
  additionalProperties: false,
} as const;

export const updateMerchantSuccessResponseSchema = {
  type: "object",
  required: ["success", "data"],
  properties: {
    success: { type: "boolean" },
    data: {
      type: "object",
      required: ["merchantId", "name", "status", "notes", "updatedAt"],
      properties: {
        merchantId: { type: "string" },
        name: { type: "string" },
        status: { type: "string" },
        notes: { type: "string", nullable: true },
        updatedAt: { type: "string", format: "date-time" },
      },
    },
  },
} as const;

export const rotateMerchantApiKeySuccessResponseSchema = {
  type: "object",
  required: ["success", "data"],
  properties: {
    success: { type: "boolean" },
    data: {
      type: "object",
      required: ["merchantId", "apiKey", "rotatedAt"],
      properties: {
        merchantId: { type: "string" },
        apiKey: { type: "string" },
        rotatedAt: { type: "string", format: "date-time" },
      },
    },
  },
} as const;

export const listMerchantEmployeesSuccessResponseSchema = {
  type: "object",
  required: ["success", "data"],
  properties: {
    success: { type: "boolean" },
    data: {
      type: "object",
      required: ["employees"],
      properties: {
        employees: {
          type: "array",
          items: {
            type: "object",
            required: [
              "employeeId",
              "merchantId",
              "externalEmployeeId",
              "internalEmployeeId",
              "displayName",
              "phoneNumber",
              "email",
              "role",
              "status",
              "loginIdentifier",
              "mustResetPassword",
              "createdAt",
              "updatedAt",
            ],
            properties: {
              ...merchantEmployeeBaseSchema.properties,
              loginIdentifier: { type: "string", nullable: true },
              mustResetPassword: { type: "boolean" },
              createdAt: { type: "string", format: "date-time" },
              updatedAt: { type: "string", format: "date-time" },
            },
          },
        },
      },
    },
  },
} as const;

export const createMerchantEmployeeBodySchema = {
  type: "object",
  required: [
    "externalEmployeeId",
    "displayName",
    "role",
    "loginIdentifier",
    "temporaryPassword",
  ],
  properties: {
    externalEmployeeId: { type: "string" },
    displayName: { type: "string" },
    phoneNumber: { type: "string", nullable: true },
    email: { type: "string", format: "email", nullable: true },
    role: { type: "string", enum: ["OWNER", "ADMIN", "MANAGER", "CASHIER", "STAFF"] },
    loginIdentifier: { type: "string" },
    temporaryPassword: { type: "string" },
  },
  additionalProperties: false,
} as const;

export const createMerchantEmployeeSuccessResponseSchema = {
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
        "displayName",
        "role",
        "status",
        "loginIdentifier",
        "mustResetPassword",
      ],
      properties: {
        employeeId: { type: "string" },
        merchantId: { type: "string" },
        externalEmployeeId: { type: "string" },
        internalEmployeeId: { type: "string" },
        displayName: { type: "string", nullable: true },
        role: { type: "string" },
        status: { type: "string" },
        loginIdentifier: { type: "string" },
        mustResetPassword: { type: "boolean" },
      },
    },
  },
} as const;

export const merchantEmployeeDetailSuccessResponseSchema = {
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
        "displayName",
        "phoneNumber",
        "email",
        "role",
        "status",
        "createdAt",
        "updatedAt",
      ],
      properties: {
        ...merchantEmployeeBaseSchema.properties,
        createdAt: { type: "string", format: "date-time" },
        updatedAt: { type: "string", format: "date-time" },
      },
    },
  },
} as const;

export const updateMerchantEmployeeBodySchema = {
  type: "object",
  properties: {
    displayName: { type: "string", nullable: true },
    phoneNumber: { type: "string", nullable: true },
    email: { type: "string", format: "email", nullable: true },
    role: { type: "string", enum: ["OWNER", "ADMIN", "MANAGER", "CASHIER", "STAFF"] },
    status: { type: "string", enum: ["ACTIVE", "SUSPENDED", "DELETED"] },
  },
  additionalProperties: false,
} as const;

export const updateMerchantEmployeeSuccessResponseSchema = {
  type: "object",
  required: ["success", "data"],
  properties: {
    success: { type: "boolean" },
    data: {
      type: "object",
      required: ["employeeId", "displayName", "phoneNumber", "email", "role", "status", "updatedAt"],
      properties: {
        employeeId: { type: "string" },
        displayName: { type: "string", nullable: true },
        phoneNumber: { type: "string", nullable: true },
        email: { type: "string", nullable: true },
        role: { type: "string" },
        status: { type: "string" },
        updatedAt: { type: "string", format: "date-time" },
      },
    },
  },
} as const;

const employeeStatusCommandBodySchema = {
  type: "object",
  properties: {
    reason: { type: "string" },
  },
  additionalProperties: false,
} as const;

export const merchantEmployeeStatusSuccessResponseSchema = {
  type: "object",
  required: ["success", "data"],
  properties: {
    success: { type: "boolean" },
    data: {
      type: "object",
      required: ["employeeId", "status", "updatedAt"],
      properties: {
        employeeId: { type: "string" },
        status: { type: "string" },
        updatedAt: { type: "string", format: "date-time" },
      },
    },
  },
} as const;

export const resetMerchantEmployeePasswordBodySchema = {
  type: "object",
  required: ["temporaryPassword"],
  properties: {
    temporaryPassword: { type: "string" },
  },
  additionalProperties: false,
} as const;

export const resetMerchantEmployeePasswordSuccessResponseSchema = {
  type: "object",
  required: ["success", "data"],
  properties: {
    success: { type: "boolean" },
    data: {
      type: "object",
      required: ["employeeId", "mustResetPassword", "resetAt"],
      properties: {
        employeeId: { type: "string" },
        mustResetPassword: { type: "boolean" },
        resetAt: { type: "string", format: "date-time" },
      },
    },
  },
} as const;

const mapKnownError = (error: unknown) => {
  if (error instanceof AppError || error instanceof ZodError) {
    return error;
  }

  return error;
};

export const registerMerchantInternalRoutes = (app: FastifyInstance) => {
  const merchantRepository = new PrismaMerchantRepository();
  const merchantEmployeeRepository = new PrismaMerchantEmployeeRepository();
  const credentialRepository = new PrismaMerchantEmployeeCredentialRepository();

  const onboardMerchantFromConfig = new OnboardMerchantFromConfig(merchantRepository);
  const listMerchants = new ListMerchants(merchantRepository);
  const getMerchantDetail = new GetMerchantDetail(merchantRepository);
  const updateMerchant = new UpdateMerchant(merchantRepository);
  const rotateMerchantApiKey = new RotateMerchantApiKey(merchantRepository);
  const listMerchantEmployees = new ListMerchantEmployees(
    merchantEmployeeRepository,
    credentialRepository,
  );
  const createMerchantEmployee = new CreateMerchantEmployee(
    merchantEmployeeRepository,
    credentialRepository,
  );
  const getMerchantEmployeeDetail = new GetMerchantEmployeeDetail(merchantEmployeeRepository);
  const updateMerchantEmployee = new UpdateMerchantEmployee(merchantEmployeeRepository);
  const setMerchantEmployeeStatus = new SetMerchantEmployeeStatus(merchantEmployeeRepository);
  const resetMerchantEmployeePassword = new ResetMerchantEmployeePassword(
    merchantEmployeeRepository,
    credentialRepository,
  );

  const requireMerchant = async (merchantId: string) => {
    const merchant = await merchantRepository.findById(merchantId);
    if (!merchant) {
      throw new AppError({
        code: "MERCHANT_NOT_FOUND",
        message: "Merchant not found.",
        statusCode: 404,
      });
    }

    return merchant;
  };

  app.get(
    "/internal/merchant",
    {
      preHandler: assertAdminRequest,
      schema: {
        tags: ["Internal"],
        summary: "List onboarded merchants",
        description: "Returns saved merchant accounts and their stored onboarding configs.",
        security: [{ adminBearerAuth: [] }],
      },
    },
    async () => listMerchants.execute(),
  );

  app.get(
    "/internal/merchant/:merchantId",
    {
      preHandler: assertAdminRequest,
      schema: {
        tags: ["Internal"],
        summary: "Get merchant detail",
        security: [{ adminBearerAuth: [] }],
        params: merchantParamsJsonSchema,
        response: { 200: merchantDetailSuccessResponseSchema },
      },
    },
    async (request) => {
      const { merchantId } = merchantParamsSchema.parse(request.params);
      return getMerchantDetail.execute(merchantId);
    },
  );

  app.patch(
    "/internal/merchant/:merchantId",
    {
      preHandler: assertAdminRequest,
      schema: {
        tags: ["Internal"],
        summary: "Update merchant",
        security: [{ adminBearerAuth: [] }],
        params: merchantParamsJsonSchema,
        body: updateMerchantBodySchema,
        response: { 200: updateMerchantSuccessResponseSchema },
      },
    },
    async (request) => {
      try {
        const { merchantId } = merchantParamsSchema.parse(request.params);
        const input = parseUpdateMerchantInput(request.body);
        return updateMerchant.execute(merchantId, input);
      } catch (error) {
        if (error instanceof ZodError) {
          throw new AppError({
            code: "VALIDATION_ERROR",
            message: "Invalid merchant update payload",
            statusCode: 400,
            details: error.issues,
          });
        }

        throw mapKnownError(error);
      }
    },
  );

  app.post(
    "/internal/merchant/:merchantId/regenerate-api-key",
    {
      preHandler: assertAdminRequest,
      schema: {
        tags: ["Internal"],
        summary: "Rotate merchant API key",
        security: [{ adminBearerAuth: [] }],
        params: merchantParamsJsonSchema,
        response: { 200: rotateMerchantApiKeySuccessResponseSchema },
      },
    },
    async (request) => {
      const { merchantId } = merchantParamsSchema.parse(request.params);
      return rotateMerchantApiKey.execute(merchantId);
    },
  );

  app.get(
    "/internal/merchant/:merchantId/employees",
    {
      preHandler: assertAdminRequest,
      schema: {
        tags: ["Internal"],
        summary: "List merchant employees",
        security: [{ adminBearerAuth: [] }],
        params: merchantParamsJsonSchema,
        response: { 200: listMerchantEmployeesSuccessResponseSchema },
      },
    },
    async (request) => {
      const { merchantId } = merchantParamsSchema.parse(request.params);
      await requireMerchant(merchantId);
      return listMerchantEmployees.execute(merchantId);
    },
  );

  app.post(
    "/internal/merchant/:merchantId/employees",
    {
      preHandler: assertAdminRequest,
      schema: {
        tags: ["Internal"],
        summary: "Create merchant employee",
        security: [{ adminBearerAuth: [] }],
        params: merchantParamsJsonSchema,
        body: createMerchantEmployeeBodySchema,
        response: { 200: createMerchantEmployeeSuccessResponseSchema },
      },
    },
    async (request) => {
      try {
        const { merchantId } = merchantParamsSchema.parse(request.params);
        const merchant = await requireMerchant(merchantId);
        const input = parseCreateMerchantEmployeeInput(request.body);
        return createMerchantEmployee.execute(merchant, input);
      } catch (error) {
        if (error instanceof ZodError) {
          throw new AppError({
            code: "VALIDATION_ERROR",
            message: "Invalid merchant employee payload",
            statusCode: 400,
            details: error.issues,
          });
        }

        throw mapKnownError(error);
      }
    },
  );

  app.get(
    "/internal/merchant/:merchantId/employees/:employeeId",
    {
      preHandler: assertAdminRequest,
      schema: {
        tags: ["Internal"],
        summary: "Get merchant employee detail",
        security: [{ adminBearerAuth: [] }],
        params: employeeParamsJsonSchema,
        response: { 200: merchantEmployeeDetailSuccessResponseSchema },
      },
    },
    async (request) => {
      const { merchantId, employeeId } = employeeParamsSchema.parse(request.params);
      return getMerchantEmployeeDetail.execute(merchantId, employeeId);
    },
  );

  app.patch(
    "/internal/merchant/:merchantId/employees/:employeeId",
    {
      preHandler: assertAdminRequest,
      schema: {
        tags: ["Internal"],
        summary: "Update merchant employee",
        security: [{ adminBearerAuth: [] }],
        params: employeeParamsJsonSchema,
        body: updateMerchantEmployeeBodySchema,
        response: { 200: updateMerchantEmployeeSuccessResponseSchema },
      },
    },
    async (request) => {
      try {
        const { merchantId, employeeId } = employeeParamsSchema.parse(request.params);
        const input = parseUpdateMerchantEmployeeInput(request.body);
        return updateMerchantEmployee.execute(merchantId, employeeId, input);
      } catch (error) {
        if (error instanceof ZodError) {
          throw new AppError({
            code: "VALIDATION_ERROR",
            message: "Invalid merchant employee update payload",
            statusCode: 400,
            details: error.issues,
          });
        }

        throw mapKnownError(error);
      }
    },
  );

  app.post(
    "/internal/merchant/:merchantId/employees/:employeeId/suspend",
    {
      preHandler: assertAdminRequest,
      schema: {
        tags: ["Internal"],
        summary: "Suspend merchant employee",
        security: [{ adminBearerAuth: [] }],
        params: employeeParamsJsonSchema,
        body: employeeStatusCommandBodySchema,
        response: { 200: merchantEmployeeStatusSuccessResponseSchema },
      },
    },
    async (request) => {
      const { merchantId, employeeId } = employeeParamsSchema.parse(request.params);
      parseSetMerchantEmployeeStatusInput(request.body ?? {});
      return setMerchantEmployeeStatus.execute(merchantId, employeeId, "SUSPENDED");
    },
  );

  app.post(
    "/internal/merchant/:merchantId/employees/:employeeId/activate",
    {
      preHandler: assertAdminRequest,
      schema: {
        tags: ["Internal"],
        summary: "Activate merchant employee",
        security: [{ adminBearerAuth: [] }],
        params: employeeParamsJsonSchema,
        response: { 200: merchantEmployeeStatusSuccessResponseSchema },
      },
    },
    async (request) => {
      const { merchantId, employeeId } = employeeParamsSchema.parse(request.params);
      return setMerchantEmployeeStatus.execute(merchantId, employeeId, "ACTIVE");
    },
  );

  app.delete(
    "/internal/merchant/:merchantId/employees/:employeeId",
    {
      preHandler: assertAdminRequest,
      schema: {
        tags: ["Internal"],
        summary: "Delete merchant employee",
        security: [{ adminBearerAuth: [] }],
        params: employeeParamsJsonSchema,
        response: { 200: merchantEmployeeStatusSuccessResponseSchema },
      },
    },
    async (request) => {
      const { merchantId, employeeId } = employeeParamsSchema.parse(request.params);
      return setMerchantEmployeeStatus.execute(merchantId, employeeId, "DELETED");
    },
  );

  app.post(
    "/internal/merchant/:merchantId/employees/:employeeId/reset-password",
    {
      preHandler: assertAdminRequest,
      schema: {
        tags: ["Internal"],
        summary: "Reset merchant employee password",
        security: [{ adminBearerAuth: [] }],
        params: employeeParamsJsonSchema,
        body: resetMerchantEmployeePasswordBodySchema,
        response: { 200: resetMerchantEmployeePasswordSuccessResponseSchema },
      },
    },
    async (request) => {
      try {
        const { merchantId, employeeId } = employeeParamsSchema.parse(request.params);
        const input = parseResetMerchantEmployeePasswordInput(request.body);
        return resetMerchantEmployeePassword.execute(merchantId, employeeId, input);
      } catch (error) {
        if (error instanceof ZodError) {
          throw new AppError({
            code: "VALIDATION_ERROR",
            message: "Invalid merchant employee password reset payload",
            statusCode: 400,
            details: error.issues,
          });
        }

        throw mapKnownError(error);
      }
    },
  );

  app.post(
    "/internal/merchant/onboard-config",
    {
      preHandler: assertAdminRequest,
      schema: {
        tags: ["Internal"],
        summary: "Onboard merchant from Loyalty Dapp config",
        description: "Creates or reuses a merchant identity from an uploaded onboarding config.",
        security: [{ adminBearerAuth: [] }],
        body: onboardMerchantBodySchema,
        response: {
          200: onboardMerchantSuccessResponseSchema,
        },
      },
    },
    async (request) => {
      try {
        const config = parseMerchantOnboardingConfig(request.body);
        const response = await onboardMerchantFromConfig.execute(config);

        request.log.info({
          event: "merchant_onboarded",
          merchantId: response.data?.merchantId,
          merchantName: config.businessProfile.merchantName,
          assetCode: config.loyaltyProgram.assetCode,
          network: config.network.networkName,
          timestamp: new Date().toISOString(),
        });

        return response;
      } catch (error) {
        if (error instanceof ZodError) {
          throw new AppError({
            code: "VALIDATION_ERROR",
            message: "Invalid merchant onboarding config",
            statusCode: 400,
            details: error.issues,
          });
        }

        throw mapKnownError(error);
      }
    },
  );
};
