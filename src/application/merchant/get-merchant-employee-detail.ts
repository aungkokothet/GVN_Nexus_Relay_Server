import { AppError, ok, type ResponseEnvelope } from "../../core/errors.js";
import type { MerchantEmployeeRepository } from "../../core/merchant/ports.js";

export class GetMerchantEmployeeDetail {
  constructor(private readonly merchantEmployeeRepository: MerchantEmployeeRepository) {}

  async execute(
    merchantId: string,
    employeeId: string,
  ): Promise<ResponseEnvelope<{
    employeeId: string;
    merchantId: string;
    externalEmployeeId: string;
    internalEmployeeId: string;
    displayName: string | null;
    phoneNumber: string | null;
    email: string | null;
    role: string;
    status: string;
    createdAt: string;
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

    return ok({
      employeeId: employee.id,
      merchantId: employee.merchantId,
      externalEmployeeId: employee.externalEmployeeId,
      internalEmployeeId: employee.internalEmployeeId,
      displayName: employee.displayName,
      phoneNumber: employee.phoneNumber,
      email: employee.email,
      role: employee.role,
      status: employee.status,
      createdAt: employee.createdAt.toISOString(),
      updatedAt: employee.updatedAt.toISOString(),
    });
  }
}
