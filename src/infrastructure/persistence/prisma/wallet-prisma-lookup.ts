import type {
  WalletLookup,
  WalletLookupResult,
} from "../../../core/merchant/ports.js";
import { prisma } from "./client.js";

export class PrismaWalletLookup implements WalletLookup {
  async findByUserId(userId: string): Promise<WalletLookupResult | null> {
    const wallet = await prisma.wallet.findUnique({
      where: { userId },
    });

    if (!wallet) {
      return null;
    }

    return {
      walletId: wallet.id,
      publicKey: wallet.publicKey,
      status: wallet.status,
      network: wallet.network,
    };
  }
}
