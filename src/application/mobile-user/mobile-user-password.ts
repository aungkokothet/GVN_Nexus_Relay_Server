import { randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';

export const hashMobileAppUserPassword = (password: string) => {
  const salt = randomUUID();
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
};

export const verifyMobileAppUserPassword = (password: string, passwordHash: string) => {
  const [salt, storedHash] = passwordHash.split(':');
  if (!salt || !storedHash) {
    return false;
  }

  const derived = scryptSync(password, salt, 64);
  const stored = Buffer.from(storedHash, 'hex');

  return stored.length === derived.length && timingSafeEqual(stored, derived);
};
