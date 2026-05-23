import type { FastifyInstance } from "fastify";
import { ZodError } from "zod";
import {
  ChangeMerchantEmployeePassword,
  parseChangeMerchantEmployeePasswordInput,
} from "../../../../../application/merchant/change-merchant-employee-password.js";
import { GetAuthenticatedMerchantEmployee } from "../../../../../application/merchant/get-authenticated-merchant-employee.js";
import {
  LoginMerchantEmployee,
  parseLoginMerchantEmployeeInput,
} from "../../../../../application/merchant/login-merchant-employee.js";
import { AppError } from "../../../../../core/errors.js";
import { PrismaMerchantEmployeeCredentialRepository } from "../../../../../infrastructure/persistence/prisma/merchant-employee-credential-prisma-repository.js";
import { PrismaMerchantEmployeeRepository } from "../../../../../infrastructure/persistence/prisma/merchant-employee-prisma-repository.js";
import { PrismaMerchantRepository } from "../../../../../infrastructure/persistence/prisma/merchant-prisma-repository.js";
import { authenticateMerchantClusterEmployee } from "../merchant-cluster-auth.js";

export const merchantRuntimeLoginBodySchema = {
  type: "object",
  required: ["merchantCode", "loginIdentifier", "password"],
  properties: {
    merchantCode: { type: "string" },
    loginIdentifier: { type: "string" },
    password: { type: "string" },
  },
  additionalProperties: false,
} as const;

export const merchantRuntimeAuthSuccessResponseSchema = {
  type: "object",
  required: ["success", "data"],
  properties: {
    success: { type: "boolean" },
    data: {
      type: "object",
      required: ["token", "employee", "merchant"],
      properties: {
        token: { type: "string" },
        employee: {
          type: "object",
          required: [
            "employeeId",
            "merchantId",
            "internalEmployeeId",
            "displayName",
            "email",
            "phoneNumber",
            "role",
            "status",
            "mustResetPassword",
          ],
          properties: {
            employeeId: { type: "string" },
            merchantId: { type: "string" },
            internalEmployeeId: { type: "string" },
            displayName: { type: "string", nullable: true },
            email: { type: "string", nullable: true },
            phoneNumber: { type: "string", nullable: true },
            role: { type: "string" },
            status: { type: "string" },
            mustResetPassword: { type: "boolean" },
          },
        },
        merchant: {
          type: "object",
          required: ["merchantId", "name", "assetCode", "status"],
          properties: {
            merchantId: { type: "string" },
            name: { type: "string" },
            assetCode: { type: "string" },
            status: { type: "string" },
          },
        },
      },
    },
  },
} as const;

export const merchantRuntimeMeResponseSchema = {
  type: "object",
  required: ["success", "data"],
  properties: {
    success: { type: "boolean" },
    data: {
      type: "object",
      required: ["employee", "merchant"],
      properties: {
        employee: merchantRuntimeAuthSuccessResponseSchema.properties.data.properties.employee,
        merchant: merchantRuntimeAuthSuccessResponseSchema.properties.data.properties.merchant,
      },
    },
  },
} as const;

export const merchantRuntimeChangePasswordBodySchema = {
  type: "object",
  required: ["currentPassword", "newPassword"],
  properties: {
    currentPassword: { type: "string" },
    newPassword: { type: "string", minLength: 8 },
  },
  additionalProperties: false,
} as const;

export const merchantRuntimeChangePasswordResponseSchema = {
  type: "object",
  required: ["success", "data"],
  properties: {
    success: { type: "boolean" },
    data: {
      type: "object",
      required: ["employeeId", "mustResetPassword", "updatedAt"],
      properties: {
        employeeId: { type: "string" },
        mustResetPassword: { type: "boolean" },
        updatedAt: { type: "string", format: "date-time" },
      },
    },
  },
} as const;

export const registerMerchantRuntimeAuthRoutes = (app: FastifyInstance) => {
  const merchantRepository = new PrismaMerchantRepository();
  const employeeRepository = new PrismaMerchantEmployeeRepository();
  const credentialRepository = new PrismaMerchantEmployeeCredentialRepository();

  const loginMerchantEmployee = new LoginMerchantEmployee(
    merchantRepository,
    employeeRepository,
    credentialRepository,
  );
  const getAuthenticatedMerchantEmployee =
    new GetAuthenticatedMerchantEmployee(credentialRepository);
  const changeMerchantEmployeePassword = new ChangeMerchantEmployeePassword(
    credentialRepository,
  );

  app.post(
    "/api/v1/merchant/auth/login",
    {
      schema: {
        tags: ["Public"],
        summary: "Log in a merchant employee",
        body: merchantRuntimeLoginBodySchema,
        response: {
          200: merchantRuntimeAuthSuccessResponseSchema,
        },
      },
    },
    async (request) => {
      try {
        const input = parseLoginMerchantEmployeeInput(request.body);
        return loginMerchantEmployee.execute(input);
      } catch (error) {
        if (error instanceof ZodError) {
          throw new AppError({
            code: "VALIDATION_ERROR",
            message: "Invalid merchant login payload",
            statusCode: 400,
            details: error.issues,
          });
        }

        throw error;
      }
    },
  );

  app.get(
    "/api/v1/merchant/auth/me",
    {
      schema: {
        tags: ["Public"],
        summary: "Get authenticated merchant employee",
        security: [{ merchantEmployeeBearerAuth: [] }],
        response: {
          200: merchantRuntimeMeResponseSchema,
        },
      },
    },
    async (request) => {
      const { merchant, employee } = await authenticateMerchantClusterEmployee(request);
      return getAuthenticatedMerchantEmployee.execute(merchant, employee);
    },
  );

  app.post(
    "/api/v1/merchant/auth/change-password",
    {
      schema: {
        tags: ["Public"],
        summary: "Change merchant employee password",
        security: [{ merchantEmployeeBearerAuth: [] }],
        body: merchantRuntimeChangePasswordBodySchema,
        response: {
          200: merchantRuntimeChangePasswordResponseSchema,
        },
      },
    },
    async (request) => {
      try {
        const { employee } = await authenticateMerchantClusterEmployee(request);
        const input = parseChangeMerchantEmployeePasswordInput(request.body);
        return changeMerchantEmployeePassword.execute(employee, input);
      } catch (error) {
        if (error instanceof ZodError) {
          throw new AppError({
            code: "VALIDATION_ERROR",
            message: "Invalid merchant change password payload",
            statusCode: 400,
            details: error.issues,
          });
        }

        throw error;
      }
    },
  );
};
