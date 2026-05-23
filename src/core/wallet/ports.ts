import type { WalletStatus } from "./wallet-status.js";
import type { WalletNetwork } from "./wallet-network.js";
import type { WalletType } from "./wallet-type.js";

export interface WalletProps {
  id: string;
  userId: string;
  publicKey: string;
  status: WalletStatus;
  network: WalletNetwork;
  walletType: WalletType;
  lastUsedAt: Date | null;
  suspendedReason: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface WalletRepository {
  save(wallet: WalletProps): Promise<void>;
  update(wallet: WalletProps): Promise<void>;
  findByUserId(userId: string): Promise<WalletProps | null>;
  findById(walletId: string): Promise<WalletProps | null>;
}

export interface SecretKeyStore {
  save(walletId: string, secretKey: string): Promise<void>;
  load(walletId: string): Promise<string>;
  delete(walletId: string): Promise<void>;
}

export interface StellarBalance {
  assetType: string;
  assetCode: string | null;
  balance: string;
}

export interface StellarClient {
  generateKeypair(): Promise<{
    publicKey: string;
    secretKey: string;
  }>;

  getBalance(publicKey: string): Promise<{
    balances: StellarBalance[];
    network: WalletNetwork;
  }>;

  submitPayment(input: {
    sourcePublicKey: string;
    destination: string;
    amount: string;
    assetCode: string;
    secretKey: string;
    network: WalletNetwork;
    memo?: string;
  }): Promise<{
    txHash: string;
  }>;
}

