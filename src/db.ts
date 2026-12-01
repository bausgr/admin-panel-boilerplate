import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client.js';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL is not set. Copy .env.example to .env and fill it in.');
}

// Runtime uses the pooled URL (DATABASE_URL). Locally it is a direct connection.
export const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
