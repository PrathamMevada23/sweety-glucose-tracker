import { calendarToday, loginSchema, registrationSchema } from '@sweety/shared';
import type { Session } from '@sweety/shared';
import bcrypt from 'bcrypt';
import { eq } from 'drizzle-orm';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import type { Config } from '../../config/env.js';
import type { Database } from '../../db/client.js';
import { users } from '../../db/schema.js';
import {
  cookieName,
  requireAuth,
  sessionCookie,
  signSession,
} from '../../middleware/auth.js';
import { ApiError, databaseError, success } from '../../utils/http.js';

export const passwordCost = 12;
const publicUser = { id: users.id, name: users.name, email: users.email };

export function authRoutes(db: Database, config: Config) {
  const router = Router();
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_request, _response, next) =>
      next(
        new ApiError(
          429,
          'RATE_LIMITED',
          'Too many attempts. Try again later.',
        ),
      ),
  });
  // Use a bcrypt hash of the same cost for unknown accounts to reduce timing differences.
  const dummyHash = bcrypt.hash('sweety-invalid-login', passwordCost);
  const data = (user: Session['user']): Session => ({
    user,
    timezone: config.timezone,
    today: calendarToday(config.timezone),
  });

  router.post('/register', limiter, async (request, response) => {
    const { name, email, password } = registrationSchema.parse(request.body);
    const passwordHash = await bcrypt.hash(password, passwordCost);
    try {
      const [user] = await db
        .insert(users)
        .values({ name, email, passwordHash })
        .returning(publicUser);
      if (!user) throw new Error('Registration did not return a user');
      response.cookie(cookieName(config), signSession(user.id, config), {
        ...sessionCookie(config),
        maxAge: config.jwtSeconds * 1000,
      });
      success(response, data(user), 201);
    } catch (error) {
      if (databaseError(error, '23505', 'users_email_unique')) {
        throw new ApiError(
          409,
          'EMAIL_IN_USE',
          'This email is already registered.',
          { email: 'This email is already registered.' },
        );
      }
      throw error;
    }
  });

  router.post('/login', limiter, async (request, response) => {
    const { email, password } = loginSchema.parse(request.body);
    const [record] = await db
      .select({ ...publicUser, passwordHash: users.passwordHash })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    const matches = await bcrypt.compare(
      password,
      record?.passwordHash ?? (await dummyHash),
    );
    if (!record || !matches)
      throw new ApiError(
        401,
        'INVALID_CREDENTIALS',
        'Email or password is incorrect.',
      );
    const user = { id: record.id, name: record.name, email: record.email };
    response.cookie(cookieName(config), signSession(user.id, config), {
      ...sessionCookie(config),
      maxAge: config.jwtSeconds * 1000,
    });
    success(response, data(user));
  });

  router.post('/logout', (_request, response) => {
    response.clearCookie(cookieName(config), sessionCookie(config));
    success(response, null);
  });

  router.get('/me', requireAuth(config), async (_request, response) => {
    const [user] = await db
      .select(publicUser)
      .from(users)
      .where(eq(users.id, response.locals.userId as string))
      .limit(1);
    if (!user)
      throw new ApiError(401, 'UNAUTHENTICATED', 'Please log in to continue.');
    success(response, data(user));
  });

  return router;
}
