import { prisma } from "./client.js";
import type { SecretKeyStore } from "../../../core/wallet/ports.js";
import {
  decryptWalletSecretPayload,
  encryptWalletSecretPayload,
} from "../../security/wallet-secret-crypto.js";

export class PrismaSecretKeyStore implements SecretKeyStore {
  async save(walletId: string, secretKey: string): Promise<void> {
    await prisma.sensitiveData.upsert({
      where: { walletId },
      update: {
        encryptedSecretKey: encryptWalletSecretPayload(secretKey),
      },
      create: {
        walletId,
        encryptedSecretKey: encryptWalletSecretPayload(secretKey),
      },
    });
  }

  async load(walletId: string): Promise<string> {
    const sensitive = await prisma.sensitiveData.findUnique({
      where: { walletId },
    });

    if (!sensitive) {
      throw new Error("Wallet secret not found");
    }

    return decryptWalletSecretPayload(sensitive.encryptedSecretKey);
  }

  async delete(walletId: string): Promise<void> {
    await prisma.sensitiveData.deleteMany({
      where: { walletId },
    });
  }
}
