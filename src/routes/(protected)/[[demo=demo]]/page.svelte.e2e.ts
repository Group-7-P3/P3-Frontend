import { expect, test } from '@playwright/test';

test.use({ storageState: { cookies: [], origins: [] } });

test('redirects unauthenticated visitors to login', async ({ page }) => {
	await page.goto('/');
	await expect(page).toHaveURL(/\/login(?:\?.*)?$/);
	await expect(page.getByRole('textbox', { name: 'Email' })).toBeVisible();
});
