import { AppError, ok, type ResponseEnvelope } from "../../core/errors.js";
import type { MerchantRepository } from "../../core/merchant/ports.js";

export class GetMerchantDetail {
  constructor(private readonly merchantRepository: MerchantRepository) {}

  async execute(merchantId: string): Promise<ResponseEnvelope<{
    merchantId: string;
    name: string;
    apiKey: string;
    assetCode: string;
    network: string;
    status: string;
    notes: string | null;
    createdAt: string;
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

    return ok({
      merchantId: merchant.id,
      name: merchant.name,
      apiKey: merchant.apiKey,
      assetCode: merchant.assetCode,
      network: merchant.network,
      status: merchant.status,
      notes: merchant.notes,
      createdAt: merchant.createdAt.toISOString(),
      updatedAt: merchant.updatedAt.toISOString(),
    });
  }
}
