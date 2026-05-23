import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

const getEncryptionKey = () => {
  const secret =
    process.env.WALLET_SECRET_ENCRYPTION_KEY ??
    process.env.MOBILE_SESSION_SECRET ??
    process.env.ADMIN_PASSWORD ??
    "wallet-secret-dev-key";

  return createHash("sha256").update(secret).digest();
};

export const encryptWalletSecretPayload = (payload: string) => {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", getEncryptionKey(), iv);
  const encrypted = Buffer.concat([
    cipher.update(payload, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return [iv.toString("base64"), authTag.toString("base64"), encrypted.toString("base64")].join(
    ".",
  );
};

export const decryptWalletSecretPayload = (value: string) => {
  const [ivBase64, authTagBase64, encryptedBase64] = value.split(".");

  if (!ivBase64 || !authTagBase64 || !encryptedBase64) {
    throw new Error("Invalid wallet secret payload");
  }

  const decipher = createDecipheriv(
    "aes-256-gcm",
    getEncryptionKey(),
    Buffer.from(ivBase64, "base64"),
  );
  decipher.setAuthTag(Buffer.from(authTagBase64, "base64"));

  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(encryptedBase64, "base64")),
    decipher.final(),
  ]);

  return decrypted.toString("utf8");
};
