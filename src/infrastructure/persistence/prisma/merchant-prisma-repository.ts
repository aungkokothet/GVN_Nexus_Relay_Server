import type { Merchant, MerchantStatus } from "../../../core/merchant/merchant.js";
import type {
  CreateMerchantRecord,
  MerchantRepository,
} from "../../../core/merchant/ports.js";
import { prisma } from "./client.js";

const mapMerchant = (merchant: {
  id: string;
  name: string;
  apiKey: string;
  assetCode: string;
  network: string;
  status: MerchantStatus;
  notes: string | null;
  configJson: string;
  createdAt: Date;
  updatedAt: Date;
}): Merchant => ({
  ...merchant,
});

export class PrismaMerchantRepository implements MerchantRepository {
  async findByAssetCode(assetCode: string): Promise<Merchant | null> {
    const merchant = await prisma.merchant.findUnique({
      where: { assetCode },
    });

    return merchant ? mapMerchant(merchant) : null;
  }

  async findByApiKey(apiKey: string): Promise<Merchant | null> {
    const merchant = await prisma.merchant.findUnique({
      where: { apiKey },
    });

    return merchant ? mapMerchant(merchant) : null;
  }

  async findById(merchantId: string): Promise<Merchant | null> {
    const merchant = await prisma.merchant.findUnique({
      where: { id: merchantId },
    });

    return merchant ? mapMerchant(merchant) : null;
  }

  async findAll(): Promise<Merchant[]> {
    const merchants = await prisma.merchant.findMany({
      orderBy: {
        createdAt: "desc",
      },
    });

    return merchants.map(mapMerchant);
  }

  async update(record: {
    id: string;
    name?: string;
    status?: MerchantStatus;
    notes?: string | null;
    apiKey?: string;
  }): Promise<Merchant> {
    const merchant = await prisma.merchant.update({
      where: { id: record.id },
      data: {
        name: record.name,
        status: record.status,
        notes: record.notes,
        apiKey: record.apiKey,
      },
    });

    return mapMerchant(merchant);
  }

  async create(record: CreateMerchantRecord): Promise<Merchant> {
    const merchant = await prisma.merchant.create({
      data: {
        ...record,
        status: record.status ?? "ACTIVE",
        notes: record.notes ?? null,
      },
    });

    return mapMerchant(merchant);
  }
}
