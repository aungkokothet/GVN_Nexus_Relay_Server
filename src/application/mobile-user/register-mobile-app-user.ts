import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { AppError } from '../../core/errors.js';
import type { MobileAppUserRepository } from '../../core/mobile-user/ports.js';
import { hashMobileAppUserPassword } from './mobile-user-password.js';

const registerMobileAppUserInputSchema = z.object({
  firstName: z.string().trim().min(1),
  lastName: z.string().trim().min(1),
  email: z.string().trim().email(),
  phone: z.string().trim().min(7),
  password: z.string().min(6),
  userType: z.string().trim().min(1),
});

export type RegisterMobileAppUserInput = z.infer<typeof registerMobileAppUserInputSchema>;

export const parseRegisterMobileAppUserInput = (input: unknown) =>
  registerMobileAppUserInputSchema.parse(input);

export class RegisterMobileAppUser {
  constructor(private readonly repository: MobileAppUserRepository) {}

  async execute(input: RegisterMobileAppUserInput) {
    const existing = await this.repository.findByPhone(input.phone);

    if (existing) {
      throw new AppError({
        code: 'VALIDATION_ERROR',
        message: 'Phone number already registered',
        statusCode: 409,
      });
    }

    const user = await this.repository.create({
      id: randomUUID(),
      firstName: input.firstName,
      lastName: input.lastName,
      email: input.email,
      phone: input.phone,
      passwordHash: hashMobileAppUserPassword(input.password),
      userType: input.userType,
    });

    return {
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      phone: user.phone,
      userType: user.userType,
      createdAt: user.createdAt.toISOString(),
    };
  }
}
