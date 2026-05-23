import { randomBytes } from "node:crypto";
import { AppError, ok, type ResponseEnvelope } from "../../core/errors.js";
import type { MerchantRepository } from "../../core/merchant/ports.js";

const generateApiKey = () => `sk_live_${randomBytes(24).toString("hex")}`;

export class RotateMerchantApiKey {
  constructor(private readonly merchantRepository: MerchantRepository) {}

  async execute(merchantId: string): Promise<ResponseEnvelope<{
    merchantId: string;
    apiKey: string;
    rotatedAt: string;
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
      apiKey: generateApiKey(),
    });

    return ok({
      merchantId: updated.id,
      apiKey: updated.apiKey,
      rotatedAt: updated.updatedAt.toISOString(),
    });
  }
}
