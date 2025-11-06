import 'dotenv/config';
import { drizzle } from 'drizzle-orm/node-postgres';
import * as authSchema from './schema/auth';
import * as hrisSchema from './schema/hris';

export const db = drizzle(process.env.DATABASE_URL!, {
  schema: { ...authSchema, ...hrisSchema }
});

// Export all schemas for easy access
export * from './schema/auth';
export * from './schema/hris';