import { z } from 'zod';
import { AppError } from '../../core/errors.js';
import type { MobileAppUserRepository } from '../../core/mobile-user/ports.js';
import { verifyMobileAppUserPassword } from './mobile-user-password.js';
import { createMobileAppUserSessionToken } from '../../interfaces/http/rest/public/mobile-user-session.js';

const loginMobileAppUserInputSchema = z.object({
  phone: z.string().trim().min(7),
  password: z.string().min(6),
  token: z.string().optional().nullable(),
});

export type LoginMobileAppUserInput = z.infer<typeof loginMobileAppUserInputSchema>;

export const parseLoginMobileAppUserInput = (input: unknown) =>
  loginMobileAppUserInputSchema.parse(input);

export class LoginMobileAppUser {
  constructor(private readonly repository: MobileAppUserRepository) {}

  async execute(input: LoginMobileAppUserInput) {
    const user = await this.repository.findByPhone(input.phone);

    if (!user || !verifyMobileAppUserPassword(input.password, user.passwordHash)) {
      throw new AppError({
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid phone or password',
        statusCode: 401,
      });
    }

    return {
      token: createMobileAppUserSessionToken({
        userId: user.id,
        phone: user.phone,
      }),
      user: {
        id: user.id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        phone: user.phone,
        userType: user.userType,
      },
    };
  }
}
