import { AppError, ok, type ResponseEnvelope } from "../../core/errors.js";
import type {
  MerchantEmployeeCredentialRepository,
  MerchantEmployeeRepository,
} from "../../core/merchant/ports.js";

export class ListMerchantEmployees {
  constructor(
    private readonly merchantEmployeeRepository: MerchantEmployeeRepository,
    private readonly credentialRepository: MerchantEmployeeCredentialRepository,
  ) {}

  async execute(merchantId: string): Promise<ResponseEnvelope<{
    employees: Array<{
      employeeId: string;
      merchantId: string;
      externalEmployeeId: string;
      internalEmployeeId: string;
      displayName: string | null;
      phoneNumber: string | null;
      email: string | null;
      role: string;
      status: string;
      loginIdentifier: string | null;
      mustResetPassword: boolean;
      createdAt: string;
      updatedAt: string;
    }>;
  }>> {
    const employees = await this.merchantEmployeeRepository.findAllByMerchantId(merchantId);

    const enriched = await Promise.all(
      employees.map(async (employee) => {
        const credential = await this.credentialRepository.findByEmployeeId(employee.id);
        return {
          employeeId: employee.id,
          merchantId: employee.merchantId,
          externalEmployeeId: employee.externalEmployeeId,
          internalEmployeeId: employee.internalEmployeeId,
          displayName: employee.displayName,
          phoneNumber: employee.phoneNumber,
          email: employee.email,
          role: employee.role,
          status: employee.status,
          loginIdentifier: credential?.loginIdentifier ?? null,
          mustResetPassword: credential?.mustResetPassword ?? false,
          createdAt: employee.createdAt.toISOString(),
          updatedAt: employee.updatedAt.toISOString(),
        };
      }),
    );

    return ok({ employees: enriched });
  }
}
