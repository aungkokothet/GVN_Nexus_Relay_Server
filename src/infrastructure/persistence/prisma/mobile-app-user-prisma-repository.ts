import { prisma } from './client.js';
import type { CreateMobileAppUserRecord, MobileAppUserRepository } from '../../../core/mobile-user/ports.js';
import type { MobileAppUser } from '../../../core/mobile-user/user.js';

const mapMobileAppUser = (record: {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string;
  passwordHash: string;
  userType: string;
  createdAt: Date;
  updatedAt: Date;
}): MobileAppUser => ({
  ...record,
});

export class PrismaMobileAppUserRepository implements MobileAppUserRepository {
  async findByPhone(phone: string): Promise<MobileAppUser | null> {
    const user = await prisma.mobileAppUser.findUnique({
      where: { phone },
    });

    return user ? mapMobileAppUser(user) : null;
  }

  async findById(id: string): Promise<MobileAppUser | null> {
    const user = await prisma.mobileAppUser.findUnique({
      where: { id },
    });

    return user ? mapMobileAppUser(user) : null;
  }

  async create(record: CreateMobileAppUserRecord): Promise<MobileAppUser> {
    const user = await prisma.mobileAppUser.create({
      data: {
        ...record,
        email: record.email ?? null,
      },
    });

    return mapMobileAppUser(user);
  }

  async updatePasswordHash(id: string, passwordHash: string): Promise<MobileAppUser> {
    const user = await prisma.mobileAppUser.update({
      where: { id },
      data: { passwordHash },
    });

    return mapMobileAppUser(user);
  }
}

