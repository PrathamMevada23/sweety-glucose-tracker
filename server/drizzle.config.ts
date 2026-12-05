import { defineConfig } from 'drizzle-kit';
import { loadProjectEnv, postgresUrl } from './src/config/env.ts';

loadProjectEnv();
const url = postgresUrl.safeParse(process.env.DATABASE_URL);
export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  ...(url.success ? { dbCredentials: { url: url.data } } : {}),
});
