import { ok, type ResponseEnvelope } from "../../core/errors.js";
import type { MerchantRepository } from "../../core/merchant/ports.js";

export interface MerchantListItem {
  merchantId: string;
  name: string;
  apiKey: string;
  assetCode: string;
  network: string;
  status: string;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  config: Record<string, unknown>;
}

export class ListMerchants {
  constructor(private readonly merchantRepository: MerchantRepository) {}

  async execute(): Promise<ResponseEnvelope<{ merchants: MerchantListItem[] }>> {
    const merchants = await this.merchantRepository.findAll();

    return ok({
      merchants: merchants.map((merchant) => ({
        merchantId: merchant.id,
        name: merchant.name,
        apiKey: merchant.apiKey,
        assetCode: merchant.assetCode,
        network: merchant.network,
        status: merchant.status,
        notes: merchant.notes,
        createdAt: merchant.createdAt.toISOString(),
        updatedAt: merchant.updatedAt.toISOString(),
        config: JSON.parse(merchant.configJson) as Record<string, unknown>,
      })),
    });
  }
}
