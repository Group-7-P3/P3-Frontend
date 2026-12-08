import 'dotenv/config';
import { mkdir } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

const accounts = [
	{
		role: 'owner',
		email: process.env.E2E_OWNER_EMAIL,
		password: process.env.E2E_OWNER_PASSWORD
	},
	{
		role: 'admin',
		email: process.env.E2E_ADMIN_EMAIL,
		password: process.env.E2E_ADMIN_PASSWORD
	},
	{
		role: 'supporter',
		email: process.env.E2E_SUPPORTER_EMAIL,
		password: process.env.E2E_SUPPORTER_PASSWORD
	}
] as const;

for (const { role, email, password } of accounts) {
	test(`signs in as ${role}`, async ({ page, context }) => {
		if (!email || !password) {
			throw new Error(`Set E2E_${role.toUpperCase()}_EMAIL and E2E_${role.toUpperCase()}_PASSWORD.`);
		}

		await page.goto('/login');
		await page.getByRole('textbox', { name: 'Email' }).fill(email);
		await page.getByLabel('Password').fill(password);
		await page.getByRole('button', { name: 'Login' }).click();

		try {
			await expect(page).toHaveURL((url) => url.pathname === '/');
		} catch (error) {
			const message = await page.locator('#login-form div.rounded-md').textContent();
			if (message) {
				throw new Error(`Sign-in was rejected: ${message.trim()}`, { cause: error });
			}
			throw error;
		}

		await mkdir('playwright/.auth', { recursive: true });
		await context.storageState({ path: `playwright/.auth/${role}.json` });
	});
}
