import type { WalletRepository, WalletProps } from "../../../core/wallet/ports.js";
import { WalletNetwork } from "../../../core/wallet/wallet-network.js";
import { WalletStatus } from "../../../core/wallet/wallet-status.js";
import { WalletType } from "../../../core/wallet/wallet-type.js";
import { prisma } from "./client.js";

const mapWallet = (wallet: {
  id: string;
  userId: string;
  publicKey: string;
  status: string;
  network: string;
  walletType: string;
  lastUsedAt: Date | null;
  suspendedReason: string | null;
  metadata: string | null;
  createdAt: Date;
  updatedAt: Date;
}): WalletProps => ({
  id: wallet.id,
  userId: wallet.userId,
  publicKey: wallet.publicKey,
  status: wallet.status as WalletStatus,
  network: wallet.network as WalletNetwork,
  walletType: wallet.walletType as WalletType,
  lastUsedAt: wallet.lastUsedAt,
  suspendedReason: wallet.suspendedReason,
  metadata: wallet.metadata ? (JSON.parse(wallet.metadata) as Record<string, unknown>) : null,
  createdAt: wallet.createdAt,
  updatedAt: wallet.updatedAt,
});

const stringifyMetadata = (metadata: Record<string, unknown> | null) =>
  metadata ? JSON.stringify(metadata) : null;

export class PrismaWalletRepository implements WalletRepository {
  async save(wallet: WalletProps): Promise<void> {
    await prisma.wallet.create({
      data: {
        id: wallet.id,
        userId: wallet.userId,
        publicKey: wallet.publicKey,
        status: wallet.status,
        network: wallet.network,
        walletType: wallet.walletType,
        lastUsedAt: wallet.lastUsedAt,
        suspendedReason: wallet.suspendedReason,
        metadata: stringifyMetadata(wallet.metadata),
        createdAt: wallet.createdAt,
        updatedAt: wallet.updatedAt,
      },
    });
  }

  async update(wallet: WalletProps): Promise<void> {
    await prisma.wallet.update({
      where: { id: wallet.id },
      data: {
        userId: wallet.userId,
        publicKey: wallet.publicKey,
        status: wallet.status,
        network: wallet.network,
        walletType: wallet.walletType,
        lastUsedAt: wallet.lastUsedAt,
        suspendedReason: wallet.suspendedReason,
        metadata: stringifyMetadata(wallet.metadata),
      },
    });
  }

  async findByUserId(userId: string): Promise<WalletProps | null> {
    const wallet = await prisma.wallet.findUnique({
      where: { userId },
    });

    return wallet ? mapWallet(wallet) : null;
  }

  async findById(walletId: string): Promise<WalletProps | null> {
    const wallet = await prisma.wallet.findUnique({
      where: { id: walletId },
    });

    return wallet ? mapWallet(wallet) : null;
  }
}
