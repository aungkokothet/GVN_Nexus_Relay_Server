import { z } from "zod";
import { AppError, ok, type ResponseEnvelope } from "../../core/errors.js";
import type {
  MerchantEmployeeCredentialRepository,
  MerchantEmployeeRepository,
  MerchantRepository,
} from "../../core/merchant/ports.js";
import { verifyMerchantEmployeePassword } from "./merchant-employee-password.js";
import { createMerchantEmployeeSessionToken } from "../../interfaces/http/rest/public/merchant-employee-session.js";

const loginMerchantEmployeeSchema = z.object({
  merchantCode: z.string().min(1),
  loginIdentifier: z.string().min(1),
  password: z.string().min(1),
});

export type LoginMerchantEmployeeInput = z.infer<typeof loginMerchantEmployeeSchema>;

export class LoginMerchantEmployee {
  constructor(
    private readonly merchantRepository: MerchantRepository,
    private readonly merchantEmployeeRepository: MerchantEmployeeRepository,
    private readonly credentialRepository: MerchantEmployeeCredentialRepository,
  ) {}

  async execute(
    input: LoginMerchantEmployeeInput,
  ): Promise<ResponseEnvelope<{
    token: string;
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
    const merchant = await this.merchantRepository.findByAssetCode(input.merchantCode);
    if (!merchant) {
      throw new AppError({
        code: "INVALID_CREDENTIALS",
        message: "Invalid login credentials.",
        statusCode: 401,
      });
    }

    if (merchant.status !== "ACTIVE") {
      throw new AppError({
        code: "MERCHANT_INACTIVE",
        message: "Merchant is not active.",
        statusCode: 403,
      });
    }

    const credential = await this.credentialRepository.findByLoginIdentifier(
      input.loginIdentifier,
    );
    if (!credential) {
      throw new AppError({
        code: "INVALID_CREDENTIALS",
        message: "Invalid login credentials.",
        statusCode: 401,
      });
    }

    const employee = await this.merchantEmployeeRepository.findById(credential.employeeId);
    if (!employee || employee.merchantId !== merchant.id) {
      throw new AppError({
        code: "INVALID_CREDENTIALS",
        message: "Invalid login credentials.",
        statusCode: 401,
      });
    }

    if (employee.status !== "ACTIVE") {
      throw new AppError({
        code: "MERCHANT_EMPLOYEE_SUSPENDED",
        message: "Merchant employee is not active.",
        statusCode: 403,
      });
    }

    if (!verifyMerchantEmployeePassword(input.password, credential.passwordHash)) {
      throw new AppError({
        code: "INVALID_CREDENTIALS",
        message: "Invalid login credentials.",
        statusCode: 401,
      });
    }

    const token = createMerchantEmployeeSessionToken({
      employeeId: employee.id,
      merchantId: merchant.id,
      internalEmployeeId: employee.internalEmployeeId,
      role: employee.role,
      status: employee.status,
    });

    return ok({
      token,
      employee: {
        employeeId: employee.id,
        merchantId: employee.merchantId,
        internalEmployeeId: employee.internalEmployeeId,
        displayName: employee.displayName,
        email: employee.email,
        phoneNumber: employee.phoneNumber,
        role: employee.role,
        status: employee.status,
        mustResetPassword: credential.mustResetPassword,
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

export const parseLoginMerchantEmployeeInput = (input: unknown) =>
  loginMerchantEmployeeSchema.parse(input);
