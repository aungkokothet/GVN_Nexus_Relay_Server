import { WalletStatus } from "./wallet-status.js";
import { WalletNetwork } from "./wallet-network.js";
import { WalletType } from "./wallet-type.js";
import type { WalletProps } from "./ports.js";
import { AppError } from "../errors.js";

export class Wallet {
  private props: WalletProps;

  private constructor(props: WalletProps) {
    this.props = props;
  }

  static create(params: {
    id: string;
    userId: string;
    publicKey: string;
    network: WalletNetwork;
    walletType?: WalletType;
    metadata?: Record<string, unknown> | null;
  }): Wallet {
    const now = new Date();
    const props: WalletProps = {
      id: params.id,
      userId: params.userId,
      publicKey: params.publicKey,
      status: WalletStatus.CREATED,
      network: params.network,
      walletType: params.walletType ?? WalletType.USER,
      lastUsedAt: null,
      suspendedReason: null,
      metadata: params.metadata ?? null,
      createdAt: now,
      updatedAt: now,
    };
    return new Wallet(props);
  }

  static fromPersistence(props: WalletProps): Wallet {
    return new Wallet(props);
  }

  toProps(): WalletProps {
    return { ...this.props };
  }

  activate(): void {
    this.ensureNotDeleted();
    this.props.status = WalletStatus.ACTIVE;
    this.props.suspendedReason = null;
    this.touch();
  }

  suspend(reason: string): void {
    this.ensureNotDeleted();
    if (!reason.trim()) {
      throw new AppError({
        code: "VALIDATION_ERROR",
        message: "Suspension reason must not be empty.",
      });
    }
    this.props.status = WalletStatus.SUSPENDED;
    this.props.suspendedReason = reason;
    this.touch();
  }

  markDeleted(): void {
    this.props.status = WalletStatus.DELETED;
    this.touch();
  }

  canSend(): boolean {
    return this.props.status === WalletStatus.ACTIVE;
  }

  recordUsage(): void {
    this.props.lastUsedAt = new Date();
    this.touch();
  }

  private ensureNotDeleted(): void {
    if (this.props.status === WalletStatus.DELETED) {
      throw new AppError({
        code: "WALLET_DELETED",
        message: "Operation not allowed on deleted wallet.",
        statusCode: 409,
      });
    }
  }

  private touch(): void {
    this.props.updatedAt = new Date();
  }
}

