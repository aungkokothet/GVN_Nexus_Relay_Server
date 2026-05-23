import { randomBytes, randomUUID } from "node:crypto";
import { z } from "zod";
import { ok, type ResponseEnvelope } from "../../core/errors.js";
import type { OnboardedMerchantCredentials } from "../../core/merchant/merchant.js";
import type { MerchantRepository } from "../../core/merchant/ports.js";

const accountEncryptionSchema = z.object({
  method: z.string().min(1),
  kdf: z.string().min(1),
  salt: z.string().min(1),
  iv: z.string().min(1),
  version: z.number().int(),
});

const merchantOnboardingAccountSchema = z.object({
  publicKey: z.string().min(1),
  encryptedSeed: z.string().min(1),
  encryption: accountEncryptionSchema,
});

const merchantOnboardingConfigSchema = z.object({
  businessProfile: z.object({
    merchantName: z.string().min(1),
  }),
  loyaltyProgram: z.object({
    pointName: z.string().min(1),
    assetCode: z.string().min(1),
    totalSupply: z.number().positive(),
  }),
  systemAccounts: z.object({
    issuer: merchantOnboardingAccountSchema,
    distributor: merchantOnboardingAccountSchema,
  }),
  network: z.object({
    networkName: z.string().min(1),
    horizonUrl: z.string().url(),
    nownodeApiKey: z.string().min(1),
  }),
  importSource: z.string().min(1),
  packageVersion: z.string().min(1),
});

export type MerchantOnboardingConfig = z.infer<typeof merchantOnboardingConfigSchema>;

export class OnboardMerchantFromConfig {
  constructor(private readonly merchantRepository: MerchantRepository) {}

  async execute(
    config: MerchantOnboardingConfig,
  ): Promise<ResponseEnvelope<OnboardedMerchantCredentials>> {
    const assetCode = config.loyaltyProgram.assetCode;

    const existing = await this.merchantRepository.findByAssetCode(assetCode);
    if (existing) {
      return ok({
        merchantId: existing.id,
        apiKey: existing.apiKey,
      });
    }

    const merchant = await this.merchantRepository.create({
      id: randomUUID(),
      name: config.businessProfile.merchantName,
      apiKey: generateApiKey(),
      assetCode,
      network: config.network.networkName,
      configJson: JSON.stringify(config),
    });

    return ok({
      merchantId: merchant.id,
      apiKey: merchant.apiKey,
    });
  }
}

const generateApiKey = () => `sk_live_${randomBytes(24).toString("hex")}`;

export const parseMerchantOnboardingConfig = (input: unknown) =>
  merchantOnboardingConfigSchema.parse(input);

