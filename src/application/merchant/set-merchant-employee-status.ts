import { z } from "zod";
import { AppError, ok, type ResponseEnvelope } from "../../core/errors.js";
import type { MerchantEmployeeRepository } from "../../core/merchant/ports.js";

const employeeStatusSchema = z.enum(["ACTIVE", "SUSPENDED", "DELETED"]);
const setMerchantEmployeeStatusSchema = z.object({
  reason: z.string().min(1).optional(),
});

export type SetMerchantEmployeeStatusInput = z.infer<typeof setMerchantEmployeeStatusSchema>;

export class SetMerchantEmployeeStatus {
  constructor(private readonly merchantEmployeeRepository: MerchantEmployeeRepository) {}

  async execute(
    merchantId: string,
    employeeId: string,
    status: z.infer<typeof employeeStatusSchema>,
  ): Promise<ResponseEnvelope<{
    employeeId: string;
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
      status,
    });

    return ok({
      employeeId: updated.id,
      status: updated.status,
      updatedAt: updated.updatedAt.toISOString(),
    });
  }
}

export const parseSetMerchantEmployeeStatusInput = (input: unknown) =>
  setMerchantEmployeeStatusSchema.parse(input);
