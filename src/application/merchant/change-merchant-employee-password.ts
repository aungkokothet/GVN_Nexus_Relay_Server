import { z } from "zod";
import { AppError, ok, type ResponseEnvelope } from "../../core/errors.js";
import type { MerchantEmployee } from "../../core/merchant/employee.js";
import type { MerchantEmployeeCredentialRepository } from "../../core/merchant/ports.js";
import {
  hashMerchantEmployeePassword,
  verifyMerchantEmployeePassword,
} from "./merchant-employee-password.js";

const changeMerchantEmployeePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8),
});

export type ChangeMerchantEmployeePasswordInput = z.infer<
  typeof changeMerchantEmployeePasswordSchema
>;

export class ChangeMerchantEmployeePassword {
  constructor(
    private readonly credentialRepository: MerchantEmployeeCredentialRepository,
  ) {}

  async execute(
    employee: MerchantEmployee,
    input: ChangeMerchantEmployeePasswordInput,
  ): Promise<ResponseEnvelope<{
    employeeId: string;
    mustResetPassword: boolean;
    updatedAt: string;
  }>> {
    const credential = await this.credentialRepository.findByEmployeeId(employee.id);
    if (!credential) {
      throw new AppError({
        code: "MERCHANT_EMPLOYEE_NOT_FOUND",
        message: "Merchant employee credential not found.",
        statusCode: 404,
      });
    }

    if (
      !verifyMerchantEmployeePassword(input.currentPassword, credential.passwordHash)
    ) {
      throw new AppError({
        code: "INVALID_CREDENTIALS",
        message: "Current password is invalid.",
        statusCode: 401,
      });
    }

    await this.credentialRepository.upsert({
      employeeId: employee.id,
      loginIdentifier: credential.loginIdentifier,
      passwordHash: hashMerchantEmployeePassword(input.newPassword),
      mustResetPassword: false,
    });

    return ok({
      employeeId: employee.id,
      mustResetPassword: false,
      updatedAt: new Date().toISOString(),
    });
  }
}

export const parseChangeMerchantEmployeePasswordInput = (input: unknown) =>
  changeMerchantEmployeePasswordSchema.parse(input);
