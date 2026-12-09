import { expect, test } from '@playwright/test';

const accessByProject: Record<
	string,
	{ groupDescription: string; canAccessStaff: boolean; canAccessDatabase: boolean }
> = {
	owner: { groupDescription: 'For Everyone', canAccessStaff: true, canAccessDatabase: true },
	admin: { groupDescription: 'For Norway', canAccessStaff: true, canAccessDatabase: false },
	supporter: { groupDescription: 'For Italy', canAccessStaff: false, canAccessDatabase: false }
};

function getProjectAccess(projectName: string) {
	const access = accessByProject[projectName];
	if (!access) throw new Error(`No role access configuration for project "${projectName}".`);
	return access;
}

test('loads the dashboard for the configured group', async ({ page }, testInfo) => {
	const access = getProjectAccess(testInfo.project.name);
	await page.goto('/');
	await expect(page).toHaveTitle('Dashboard');
	await expect(page.getByText('Activities', { exact: true })).toBeVisible();
	await expect(page.getByText(access.groupDescription, { exact: true }).first()).toBeVisible();
});

test('enforces role-based page access', async ({ page }, testInfo) => {
	const access = getProjectAccess(testInfo.project.name);

	await page.goto('/');
	await expect(page.getByRole('link', { name: 'Staff', exact: true })).toHaveCount(
		access.canAccessStaff ? 1 : 0
	);
	await expect(page.getByRole('link', { name: 'Database', exact: true })).toHaveCount(
		access.canAccessDatabase ? 1 : 0
	);

	const staffResponse = await page.goto('/staff');
	expect(staffResponse?.status()).toBe(access.canAccessStaff ? 200 : 403);

	const databaseResponse = await page.goto('/database');
	expect(databaseResponse?.status()).toBe(access.canAccessDatabase ? 200 : 403);
});
