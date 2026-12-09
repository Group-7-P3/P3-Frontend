import 'dotenv';
import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import { hashPassword } from 'better-auth/crypto';
import postgres from 'postgres';
import * as schema from '../src/lib/server/db/auth.schema.ts';

if (process.env.NODE_ENV === 'production') {
	throw new Error('Refusing to seed E2E staff accounts in production.');
}

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
	throw new Error('DATABASE_URL is not set.');
}

function requiredEnv(name: string) {
	const value = process.env[name];
	if (!value?.trim()) {
		throw new Error(`${name} is not set.`);
	}
	return value;
}

const accounts = [
	{
		role: 'owner',
		group: 'INNOVAID',
		name: 'Playwright Owner',
		email: requiredEnv('E2E_OWNER_EMAIL').trim().toLowerCase(),
		password: requiredEnv('E2E_OWNER_PASSWORD')
	},
	{
		role: 'admin',
		group: 'Norway',
		name: 'Playwright Admin',
		email: requiredEnv('E2E_ADMIN_EMAIL').trim().toLowerCase(),
		password: requiredEnv('E2E_ADMIN_PASSWORD')
	},
	{
		role: 'supporter',
		group: 'Italy',
		name: 'Playwright Supporter',
		email: requiredEnv('E2E_SUPPORTER_EMAIL').trim().toLowerCase(),
		password: requiredEnv('E2E_SUPPORTER_PASSWORD')
	}
] as const;

if (new Set(accounts.map(({ email }) => email)).size !== accounts.length) {
	throw new Error('Each E2E staff account must use a different email address.');
}

const client = postgres(connectionString);
const db = drizzle(client, { schema });

try {
	const preparedAccounts: Array<(typeof accounts)[number] & { hashedPassword: string }> = [];
	for (const account of accounts) {
		preparedAccounts.push({ ...account, hashedPassword: await hashPassword(account.password) });
	}

	await db.transaction(async (tx) => {
		for (const account of preparedAccounts) {
			const [existing] = await tx
				.select({
					id: schema.staff.id,
					role: schema.staff.role,
					group: schema.staff.group
				})
				.from(schema.staff)
				.where(eq(schema.staff.email, account.email))
				.limit(1);

			if (existing && (existing.role !== account.role || existing.group !== account.group)) {
				throw new Error(
					`${account.email} already exists with role "${existing.role}" and group "${existing.group}"; refusing to change its access.`
				);
			}

			const userId = existing?.id ?? randomUUID();
			const now = new Date();

			if (existing) {
				await tx
					.update(schema.staff)
					.set({ emailVerified: true })
					.where(eq(schema.staff.id, userId));
			} else {
				await tx.insert(schema.staff).values({
					id: userId,
					name: account.name,
					email: account.email,
					emailVerified: true,
					role: account.role,
					group: account.group
				});
			}

			const [credential] = await tx
				.select({ id: schema.account.id })
				.from(schema.account)
				.where(and(eq(schema.account.userId, userId), eq(schema.account.providerId, 'credential')))
				.limit(1);

			if (credential) {
				await tx
					.update(schema.account)
					.set({ password: account.hashedPassword, updatedAt: now })
					.where(eq(schema.account.id, credential.id));
			} else {
				await tx.insert(schema.account).values({
					id: randomUUID(),
					userId,
					accountId: userId,
					providerId: 'credential',
					password: account.hashedPassword,
					createdAt: now,
					updatedAt: now
				});
			}
		}
	});

	for (const { role, group, email } of accounts) {
		console.log(`Seeded E2E ${role} account for ${group}: ${email}`);
	}
} finally {
	await client.end();
}
