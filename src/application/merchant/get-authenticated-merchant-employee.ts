import { ok, type ResponseEnvelope } from "../../core/errors.js";
import type { MerchantEmployee } from "../../core/merchant/employee.js";
import type { Merchant } from "../../core/merchant/merchant.js";
import type { MerchantEmployeeCredentialRepository } from "../../core/merchant/ports.js";

export class GetAuthenticatedMerchantEmployee {
  constructor(
    private readonly credentialRepository: MerchantEmployeeCredentialRepository,
  ) {}

  async execute(
    merchant: Merchant,
    employee: MerchantEmployee,
  ): Promise<ResponseEnvelope<{
    employee: {
      employeeId: string;
      merchantId: string;
      internalEmployeeId: string;
      displayName: string | null;
      email: string | null;
      phoneNumber: string | null;
      role: string;
      status: string;
      mustResetPassword: boolean;
    };
    merchant: {
      merchantId: string;
      name: string;
      assetCode: string;
      status: string;
    };
  }>> {
    const credential = await this.credentialRepository.findByEmployeeId(employee.id);

    return ok({
      employee: {
        employeeId: employee.id,
        merchantId: employee.merchantId,
        internalEmployeeId: employee.internalEmployeeId,
        displayName: employee.displayName,
        email: employee.email,
        phoneNumber: employee.phoneNumber,
        role: employee.role,
        status: employee.status,
        mustResetPassword: credential?.mustResetPassword ?? false,
      },
      merchant: {
        merchantId: merchant.id,
        name: merchant.name,
        assetCode: merchant.assetCode,
        status: merchant.status,
      },
    });
  }
}
