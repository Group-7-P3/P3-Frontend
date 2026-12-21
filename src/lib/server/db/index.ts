// src/lib/server/db/index.ts
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';
import { DATABASE_URL, DEMO_DATABASE_URL } from '$app/env/private';

if (!DATABASE_URL) throw new Error('DATABASE_URL is not set');
if (!DEMO_DATABASE_URL) throw new Error('DEMO_DATABASE_URL is not set');

const client = postgres(DATABASE_URL);
const demoClient = postgres(DEMO_DATABASE_URL);

export const db = drizzle(client, { schema });
export const demoDb = drizzle(demoClient, { schema });
