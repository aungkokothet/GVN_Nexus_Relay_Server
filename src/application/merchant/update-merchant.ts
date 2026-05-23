import { z } from "zod";
import { AppError, ok, type ResponseEnvelope } from "../../core/errors.js";
import type { MerchantStatus } from "../../core/merchant/merchant.js";
import type { MerchantRepository } from "../../core/merchant/ports.js";

const updateMerchantSchema = z.object({
  name: z.string().min(1).optional(),
  status: z.enum(["CREATED", "ACTIVE", "SUSPENDED", "DELETED"]).optional(),
  notes: z.string().nullable().optional(),
});

export type UpdateMerchantInput = z.infer<typeof updateMerchantSchema>;

export class UpdateMerchant {
  constructor(private readonly merchantRepository: MerchantRepository) {}

  async execute(
    merchantId: string,
    input: UpdateMerchantInput,
  ): Promise<ResponseEnvelope<{
    merchantId: string;
    name: string;
    status: MerchantStatus;
    notes: string | null;
    updatedAt: string;
  }>> {
    const merchant = await this.merchantRepository.findById(merchantId);
    if (!merchant) {
      throw new AppError({
        code: "MERCHANT_NOT_FOUND",
        message: "Merchant not found.",
        statusCode: 404,
      });
    }

    const updated = await this.merchantRepository.update({
      id: merchantId,
      name: input.name,
      status: input.status,
      notes: input.notes,
    });

    return ok({
      merchantId: updated.id,
      name: updated.name,
      status: updated.status,
      notes: updated.notes,
      updatedAt: updated.updatedAt.toISOString(),
    });
  }
}

export const parseUpdateMerchantInput = (input: unknown) =>
  updateMerchantSchema.parse(input);
