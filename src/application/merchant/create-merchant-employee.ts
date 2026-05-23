import { z } from "zod";
import { AppError, ok, type ResponseEnvelope } from "../../core/errors.js";
import type {
  MerchantEmployee,
  MerchantEmployeeRole,
} from "../../core/merchant/employee.js";
import type { Merchant } from "../../core/merchant/merchant.js";
import type {
  MerchantEmployeeCredentialRepository,
  MerchantEmployeeRepository,
} from "../../core/merchant/ports.js";
import { hashMerchantEmployeePassword } from "./merchant-employee-password.js";

const createMerchantEmployeeSchema = z.object({
  externalEmployeeId: z.string().min(1),
  displayName: z.string().min(1),
  phoneNumber: z.string().min(1).nullable().optional(),
  email: z.string().email().nullable().optional(),
  role: z.enum(["OWNER", "ADMIN", "MANAGER", "CASHIER", "STAFF"]),
  loginIdentifier: z.string().min(1),
  temporaryPassword: z.string().min(8),
});

export type CreateMerchantEmployeeInput = z.infer<typeof createMerchantEmployeeSchema>;

const buildMerchantInternalEmployeeId = (
  merchantId: string,
  externalEmployeeId: string,
) => `${merchantId}:employee:${externalEmployeeId}`;

export class CreateMerchantEmployee {
  constructor(
    private readonly merchantEmployeeRepository: MerchantEmployeeRepository,
    private readonly credentialRepository: MerchantEmployeeCredentialRepository,
  ) {}

  async execute(
    merchant: Merchant,
    input: CreateMerchantEmployeeInput,
  ): Promise<ResponseEnvelope<{
    employeeId: string;
    merchantId: string;
    externalEmployeeId: string;
    internalEmployeeId: string;
    displayName: string | null;
    role: MerchantEmployeeRole;
    status: string;
    loginIdentifier: string;
    mustResetPassword: boolean;
  }>> {
    const existing = await this.merchantEmployeeRepository.findByMerchantAndExternalEmployeeId(
      merchant.id,
      input.externalEmployeeId,
    );

    if (existing) {
      throw new AppError({
        code: "MERCHANT_EMPLOYEE_ALREADY_EXISTS",
        message: "Merchant employee already exists.",
        statusCode: 409,
      });
    }

    const employee = await this.merchantEmployeeRepository.create({
      merchantId: merchant.id,
      externalEmployeeId: input.externalEmployeeId,
      internalEmployeeId: buildMerchantInternalEmployeeId(
        merchant.id,
        input.externalEmployeeId,
      ),
      role: input.role,
      displayName: input.displayName,
      phoneNumber: input.phoneNumber ?? null,
      email: input.email ?? null,
      metadataJson: null,
    });

    const credential = await this.credentialRepository.create({
      employeeId: employee.id,
      loginIdentifier: input.loginIdentifier,
      passwordHash: hashMerchantEmployeePassword(input.temporaryPassword),
      mustResetPassword: true,
    });

    return ok({
      employeeId: employee.id,
      merchantId: employee.merchantId,
      externalEmployeeId: employee.externalEmployeeId,
      internalEmployeeId: employee.internalEmployeeId,
      displayName: employee.displayName,
      role: employee.role,
      status: employee.status,
      loginIdentifier: credential.loginIdentifier,
      mustResetPassword: credential.mustResetPassword,
    });
  }
}

export const parseCreateMerchantEmployeeInput = (input: unknown) =>
  createMerchantEmployeeSchema.parse(input);
