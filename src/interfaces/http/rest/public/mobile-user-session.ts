import { createHmac, timingSafeEqual } from 'node:crypto';
import { AppError } from '../../../../core/errors.js';

const sessionLifetimeSeconds = 60 * 60 * 24 * 7;

interface MobileAppUserSessionTokenPayload {
  sub: string;
  phone: string;
  exp: number;
}

const encodeBase64Url = (value: string) =>
  Buffer.from(value, 'utf8').toString('base64url');

const decodeBase64Url = (value: string) =>
  Buffer.from(value, 'base64url').toString('utf8');

const getSessionSecret = () =>
  process.env.MOBILE_SESSION_SECRET ??
  process.env.ADMIN_PASSWORD ??
  'mobile-runtime-dev-secret';

const sign = (payload: string) =>
  createHmac('sha256', getSessionSecret()).update(payload).digest('base64url');

export const createMobileAppUserSessionToken = (input: {
  userId: string;
  phone: string;
}) => {
  const payload: MobileAppUserSessionTokenPayload = {
    sub: input.userId,
    phone: input.phone,
    exp: Math.floor(Date.now() / 1000) + sessionLifetimeSeconds,
  };

  const encodedPayload = encodeBase64Url(JSON.stringify(payload));
  const signature = sign(encodedPayload);

  return `${encodedPayload}.${signature}`;
};

export const parseMobileAppUserSessionToken = (token: string): MobileAppUserSessionTokenPayload => {
  const [encodedPayload, providedSignature] = token.split('.');

  if (!encodedPayload || !providedSignature) {
    throw new AppError({
      code: 'UNAUTHORIZED',
      message: 'Invalid mobile user session',
      statusCode: 401,
    });
  }

  const expectedSignature = sign(encodedPayload);
  const providedBuffer = Buffer.from(providedSignature, 'utf8');
  const expectedBuffer = Buffer.from(expectedSignature, 'utf8');

  if (
    providedBuffer.length !== expectedBuffer.length ||
    !timingSafeEqual(providedBuffer, expectedBuffer)
  ) {
    throw new AppError({
      code: 'UNAUTHORIZED',
      message: 'Invalid mobile user session',
      statusCode: 401,
    });
  }

  const payload = JSON.parse(decodeBase64Url(encodedPayload)) as MobileAppUserSessionTokenPayload;

  if (payload.exp <= Math.floor(Date.now() / 1000)) {
    throw new AppError({
      code: 'UNAUTHORIZED',
      message: 'Mobile user session expired',
      statusCode: 401,
    });
  }

  return payload;
};
