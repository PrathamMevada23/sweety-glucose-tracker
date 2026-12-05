import { fileURLToPath } from 'node:url';
import { z } from 'zod';

export function loadProjectEnv() {
  // Source config lives one level deeper than compiled config, but both share the same server root.
  const path = fileURLToPath(new URL('../../../.env', import.meta.url));
  try {
    process.loadEnvFile(path);
  } catch (error) {
    if (
      !(error instanceof Error) ||
      !('code' in error) ||
      error.code !== 'ENOENT'
    )
      throw error;
  }
}

export const postgresUrl = z
  .string()
  .url()
  .refine((value) => /^postgres(?:ql)?:\/\//.test(value));

const environment = z
  .object({
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    DATABASE_URL: postgresUrl,
    JWT_SECRET: z.string().min(32),
    JWT_EXPIRES_IN: z
      .string()
      .regex(/^[1-9]\d{0,2}[smhd]$/)
      .default('1d'),
    CLIENT_ORIGIN: z.url().refine((value) => {
      try {
        const url = new URL(value);
        return (
          ['http:', 'https:'].includes(url.protocol) && value === url.origin
        );
      } catch {
        return false;
      }
    }),
    APP_TIMEZONE: z
      .string()
      .default('Asia/Kolkata')
      .refine((value) => {
        try {
          new Intl.DateTimeFormat('en', { timeZone: value });
          return true;
        } catch {
          return false;
        }
      }),
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),
  })
  .superRefine((env, context) => {
    if (env.NODE_ENV !== 'production') return;
    if (!env.CLIENT_ORIGIN.startsWith('https://')) {
      context.addIssue({
        code: 'custom',
        path: ['CLIENT_ORIGIN'],
        message: 'HTTPS is required.',
      });
    }
    if (env.JWT_SECRET.startsWith('replace-')) {
      context.addIssue({
        code: 'custom',
        path: ['JWT_SECRET'],
        message: 'Set a randomly generated secret.',
      });
    }
  });

export type Config = {
  production: boolean;
  port: number;
  databaseUrl: string;
  jwtSecret: string;
  jwtSeconds: number;
  clientOrigin: string;
  timezone: string;
  trustProxyHops: number;
};

export function readConfig(): Config {
  loadProjectEnv();
  const result = environment.safeParse(process.env);
  if (!result.success) {
    throw new Error(
      `Invalid environment variables: ${result.error.issues.map((issue) => issue.path.join('.')).join(', ')}.`,
    );
  }
  const env = result.data;
  const units: Record<string, number> = { s: 1, m: 60, h: 3600, d: 86400 };
  return {
    production: env.NODE_ENV === 'production',
    port: env.PORT,
    databaseUrl: env.DATABASE_URL,
    jwtSecret: env.JWT_SECRET,
    jwtSeconds:
      Number(env.JWT_EXPIRES_IN.slice(0, -1)) *
      (units[env.JWT_EXPIRES_IN.slice(-1)] ?? 1),
    clientOrigin: env.CLIENT_ORIGIN,
    timezone: env.APP_TIMEZONE,
    trustProxyHops: env.TRUST_PROXY_HOPS,
  };
}
