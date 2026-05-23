import type { MobileAppUser } from './user.js';

export interface CreateMobileAppUserRecord {
  id: string;
  firstName: string;
  lastName: string;
  email?: string | null;
  phone: string;
  passwordHash: string;
  userType: string;
}

export interface MobileAppUserRepository {
  findByPhone(phone: string): Promise<MobileAppUser | null>;
  findById(id: string): Promise<MobileAppUser | null>;
  create(record: CreateMobileAppUserRecord): Promise<MobileAppUser>;
  updatePasswordHash(id: string, passwordHash: string): Promise<MobileAppUser>;
}
