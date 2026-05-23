import { z } from "zod";
import { AppError, ok, type ResponseEnvelope } from "../../core/errors.js";
import type {
  MerchantEmployeeCredentialRepository,
  MerchantEmployeeRepository,
} from "../../core/merchant/ports.js";
import { hashMerchantEmployeePassword } from "./merchant-employee-password.js";

const resetMerchantEmployeePasswordSchema = z.object({
  temporaryPassword: z.string().min(8),
});

export type ResetMerchantEmployeePasswordInput = z.infer<typeof resetMerchantEmployeePasswordSchema>;

export class ResetMerchantEmployeePassword {
  constructor(
    private readonly merchantEmployeeRepository: MerchantEmployeeRepository,
    private readonly credentialRepository: MerchantEmployeeCredentialRepository,
  ) {}

  async execute(
    merchantId: string,
    employeeId: string,
    input: ResetMerchantEmployeePasswordInput,
  ): Promise<ResponseEnvelope<{
    employeeId: string;
    mustResetPassword: boolean;
    resetAt: string;
  }>> {
    const employee = await this.merchantEmployeeRepository.findById(employeeId);
    if (!employee || employee.merchantId !== merchantId) {
      throw new AppError({
        code: "MERCHANT_EMPLOYEE_NOT_FOUND",
        message: "Merchant employee not found.",
        statusCode: 404,
      });
    }

    const existingCredential = await this.credentialRepository.findByEmployeeId(employeeId);

    await this.credentialRepository.upsert({
      employeeId,
      loginIdentifier:
        existingCredential?.loginIdentifier ??
        employee.email ??
        employee.phoneNumber ??
        employee.internalEmployeeId,
      passwordHash: hashMerchantEmployeePassword(input.temporaryPassword),
      mustResetPassword: true,
    });

    return ok({
      employeeId,
      mustResetPassword: true,
      resetAt: new Date().toISOString(),
    });
  }
}

export const parseResetMerchantEmployeePasswordInput = (input: unknown) =>
  resetMerchantEmployeePasswordSchema.parse(input);
