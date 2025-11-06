#!/usr/bin/env tsx

import 'dotenv/config';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { db } from '../db/index.js';

async function setupDatabase() {
  console.log('🚀 Starting database setup...');

  try {
    // Run migrations
    console.log('📋 Running database migrations...');
    await migrate(db, { migrationsFolder: './drizzle' });
    console.log('✅ Database migrations completed');

    // Run seed data
    console.log('🌱 Seeding initial data...');
    const { seed } = await import('../db/seed.js');
    await seed();
    console.log('✅ Database setup completed successfully!');

    process.exit(0);
  } catch (error) {
    console.error('❌ Database setup failed:', error);
    process.exit(1);
  }
}

setupDatabase();