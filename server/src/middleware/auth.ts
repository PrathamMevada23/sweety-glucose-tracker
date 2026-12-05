import type { CookieOptions, RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import type { Config } from '../config/env.js';
import { ApiError } from '../utils/http.js';

const issuer = 'sweety';
const audience = 'sweety-web';
const subject = z.uuid();
const cookieName = (config: Config) =>
  config.production ? '__Host-sweety_session' : 'sweety_session';

export function sessionCookie(config: Config): CookieOptions {
  return {
    httpOnly: true,
    secure: config.production,
    sameSite: 'lax',
    path: '/',
  };
}

export function signSession(userId: string, config: Config) {
  return jwt.sign({}, config.jwtSecret, {
    algorithm: 'HS256',
    issuer,
    audience,
    subject: userId,
    expiresIn: config.jwtSeconds,
  });
}

export function requireAuth(config: Config): RequestHandler {
  return (request, response, next) => {
    try {
      const token: unknown = request.cookies[cookieName(config)];
      if (typeof token !== 'string') throw new Error('Missing session');
      const payload = jwt.verify(token, config.jwtSecret, {
        algorithms: ['HS256'],
        issuer,
        audience,
      });
      if (typeof payload === 'string' || typeof payload.exp !== 'number')
        throw new Error('Invalid session');
      response.locals.userId = subject.parse(payload.sub);
    } catch {
      next(new ApiError(401, 'UNAUTHENTICATED', 'Please log in to continue.'));
      return;
    }
    next();
  };
}

export { cookieName };
