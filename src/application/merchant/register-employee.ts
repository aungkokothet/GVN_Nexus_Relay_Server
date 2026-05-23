import { z } from "zod";
import { ok, type ResponseEnvelope } from "../../core/errors.js";
import type {
  MerchantEmployeeRole,
  RegisteredMerchantEmployee,
} from "../../core/merchant/employee.js";
import type { Merchant } from "../../core/merchant/merchant.js";
import type { MerchantEmployeeRepository } from "../../core/merchant/ports.js";

const merchantEmployeeRoleSchema = z.enum([
  "OWNER",
  "ADMIN",
  "MANAGER",
  "CASHIER",
  "STAFF",
]);

const registerEmployeeSchema = z.object({
  externalEmployeeId: z.string().min(1),
  role: merchantEmployeeRoleSchema.default("STAFF"),
  displayName: z.string().min(1).nullable().optional(),
  phoneNumber: z.string().min(1).nullable().optional(),
  email: z.string().email().nullable().optional(),
  metadata: z.record(z.unknown()).nullable().optional(),
});

export type RegisterMerchantEmployeeInput = z.infer<typeof registerEmployeeSchema>;

const buildMerchantInternalEmployeeId = (
  merchantId: string,
  externalEmployeeId: string,
) => `${merchantId}:employee:${externalEmployeeId}`;

export class RegisterMerchantEmployee {
  constructor(
    private readonly merchantEmployeeRepository: MerchantEmployeeRepository,
  ) {}

  async execute(
    merchant: Merchant,
    input: RegisterMerchantEmployeeInput,
  ): Promise<ResponseEnvelope<RegisteredMerchantEmployee>> {
    const employee = await this.merchantEmployeeRepository.upsert({
      merchantId: merchant.id,
      externalEmployeeId: input.externalEmployeeId,
      internalEmployeeId: buildMerchantInternalEmployeeId(
        merchant.id,
        input.externalEmployeeId,
      ),
      role: input.role as MerchantEmployeeRole,
      displayName: input.displayName ?? null,
      phoneNumber: input.phoneNumber ?? null,
      email: input.email ?? null,
      metadataJson: input.metadata ? JSON.stringify(input.metadata) : null,
    });

    return ok({
      employeeId: employee.id,
      merchantId: employee.merchantId,
      externalEmployeeId: employee.externalEmployeeId,
      internalEmployeeId: employee.internalEmployeeId,
      role: employee.role,
      status: employee.status,
      displayName: employee.displayName,
      phoneNumber: employee.phoneNumber,
      email: employee.email,
    });
  }
}

export const parseRegisterMerchantEmployeeInput = (input: unknown) =>
  registerEmployeeSchema.parse(input);
