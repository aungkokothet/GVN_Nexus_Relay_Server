export type MerchantStatus = "CREATED" | "ACTIVE" | "SUSPENDED" | "DELETED";

export interface Merchant {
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
}

export interface OnboardedMerchantCredentials {
  merchantId: string;
  apiKey: string;
}

export const buildMerchantInternalUserId = (
  merchantId: string,
  externalCustomerId: string,
) => `${merchantId}:${externalCustomerId}`;
