import { randomUUID, scryptSync } from "node:crypto";
import { z } from "zod";
import { AppError, ok, type ResponseEnvelope } from "../../core/errors.js";
import type { MerchantEmployeeRole } from "../../core/merchant/employee.js";
import type { MerchantEmployeeRepository } from "../../core/merchant/ports.js";

const updateMerchantEmployeeSchema = z.object({
  displayName: z.string().min(1).nullable().optional(),
  phoneNumber: z.string().min(1).nullable().optional(),
  email: z.string().email().nullable().optional(),
  role: z.enum(["OWNER", "ADMIN", "MANAGER", "CASHIER", "STAFF"]).optional(),
  status: z.enum(["ACTIVE", "SUSPENDED", "DELETED"]).optional(),
});

export type UpdateMerchantEmployeeInput = z.infer<typeof updateMerchantEmployeeSchema>;

export class UpdateMerchantEmployee {
  constructor(private readonly merchantEmployeeRepository: MerchantEmployeeRepository) {}

  async execute(
    merchantId: string,
    employeeId: string,
    input: UpdateMerchantEmployeeInput,
  ): Promise<ResponseEnvelope<{
    employeeId: string;
    displayName: string | null;
    phoneNumber: string | null;
    email: string | null;
    role: MerchantEmployeeRole;
    status: string;
    updatedAt: string;
  }>> {
    const employee = await this.merchantEmployeeRepository.findById(employeeId);
    if (!employee || employee.merchantId !== merchantId) {
      throw new AppError({
        code: "MERCHANT_EMPLOYEE_NOT_FOUND",
        message: "Merchant employee not found.",
        statusCode: 404,
      });
    }

    const updated = await this.merchantEmployeeRepository.update({
      id: employeeId,
      displayName: input.displayName,
      phoneNumber: input.phoneNumber,
      email: input.email,
      role: input.role,
      status: input.status,
    });

    return ok({
      employeeId: updated.id,
      displayName: updated.displayName,
      phoneNumber: updated.phoneNumber,
      email: updated.email,
      role: updated.role,
      status: updated.status,
      updatedAt: updated.updatedAt.toISOString(),
    });
  }
}

export const parseUpdateMerchantEmployeeInput = (input: unknown) =>
  updateMerchantEmployeeSchema.parse(input);
