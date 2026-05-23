import type { FastifyInstance, FastifyReply } from 'fastify';
import { ZodError } from 'zod';
import { LinkMobileUserToMerchantCustomer } from '../../../../../application/mobile-user/link-mobile-user-to-merchant-customer.js';
import { AppError } from '../../../../../core/errors.js';
import { LoginMobileAppUser, parseLoginMobileAppUserInput } from '../../../../../application/mobile-user/login-mobile-app-user.js';
import { RegisterMobileAppUser, parseRegisterMobileAppUserInput } from '../../../../../application/mobile-user/register-mobile-app-user.js';
import { PrismaMerchantCustomerRepository } from '../../../../../infrastructure/persistence/prisma/merchant-customer-prisma-repository.js';
import { PrismaMobileAppUserRepository } from '../../../../../infrastructure/persistence/prisma/mobile-app-user-prisma-repository.js';
import { authenticateMerchant, merchantApiKeyHeaderName } from '../merchant-auth.js';

const sendMobileError = (reply: FastifyReply, statusCode: number, message: string, code?: string) =>
  reply.status(statusCode).send({
    statusCode,
    code,
    message,
  });

export const registerMobileAuthRoutes = (app: FastifyInstance) => {
  const repository = new PrismaMobileAppUserRepository();
  const registerMobileAppUser = new RegisterMobileAppUser(repository);
  const loginMobileAppUser = new LoginMobileAppUser(repository);
  const linkMobileUserToMerchantCustomer = new LinkMobileUserToMerchantCustomer(
    new PrismaMerchantCustomerRepository(),
  );

  app.post('/api/v1/SignUp', async (request, reply) => {
    try {
      const merchant = await authenticateMerchant(request);
      const input = parseRegisterMobileAppUserInput(request.body);
      const user = await registerMobileAppUser.execute(input);
      await linkMobileUserToMerchantCustomer.execute(merchant, user);

      return reply.send({
        code: 'OK',
        data: user,
      });
    } catch (error) {
      if (error instanceof ZodError) {
        return sendMobileError(reply, 400, error.issues[0]?.message ?? 'Invalid registration payload', 'VALIDATION_ERROR');
      }

      if (error instanceof AppError) {
        if (error.code === 'UNAUTHORIZED') {
          return sendMobileError(
            reply,
            error.statusCode,
            `Valid merchant API key required in ${merchantApiKeyHeaderName}`,
            error.code,
          );
        }

        return sendMobileError(reply, error.statusCode, error.message, error.code);
      }

      request.log.error(error);
      return sendMobileError(reply, 500, 'Unexpected server error', 'UNKNOWN_ERROR');
    }
  });

  app.post('/api/v1/signin', async (request, reply) => {
    try {
      const merchant = await authenticateMerchant(request);
      const input = parseLoginMobileAppUserInput(request.body);
      const session = await loginMobileAppUser.execute(input);
      await linkMobileUserToMerchantCustomer.execute(merchant, session.user);

      return reply.send({
        code: 'OK',
        token: session.token,
        data: session.user,
      });
    } catch (error) {
      if (error instanceof ZodError) {
        return sendMobileError(reply, 400, error.issues[0]?.message ?? 'Invalid login payload', 'VALIDATION_ERROR');
      }

      if (error instanceof AppError) {
        if (error.code === 'UNAUTHORIZED') {
          return sendMobileError(
            reply,
            error.statusCode,
            `Valid merchant API key required in ${merchantApiKeyHeaderName}`,
            error.code,
          );
        }

        return sendMobileError(reply, error.statusCode, error.message, error.code);
      }

      request.log.error(error);
      return sendMobileError(reply, 500, 'Unexpected server error', 'UNKNOWN_ERROR');
    }
  });
};
