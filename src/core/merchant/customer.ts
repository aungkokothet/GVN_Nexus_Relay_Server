export type MerchantActorStatus = "ACTIVE" | "SUSPENDED" | "DELETED";

export interface MerchantCustomer {
  id: string;
  merchantId: string;
  externalCustomerId: string;
  internalUserId: string;
  displayName: string | null;
  phoneNumber: string | null;
  email: string | null;
  status: MerchantActorStatus;
  metadataJson: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface RegisteredMerchantCustomer {
  customerId: string;
  merchantId: string;
  externalCustomerId: string;
  internalUserId: string;
  status: MerchantActorStatus;
  displayName: string | null;
  phoneNumber: string | null;
  email: string | null;
  wallet: {
    exists: boolean;
    walletId: string | null;
    publicKey: string | null;
    status: string | null;
    network: string | null;
  };
}
