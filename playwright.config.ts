import { defineConfig } from '@playwright/test';

export default defineConfig({
	webServer: {
		command: 'npm run build && npm run preview',
		port: 4173,
		env: { ORIGIN: 'http://localhost:4173' }
	},
	testMatch: '**/*.e2e.{ts,js}',
	use: { baseURL: 'http://localhost:4173' },
	projects: [
		{
			name: 'setup',
			testMatch: '**/*.setup.ts'
		},
		{
			name: 'owner',
			dependencies: ['setup'],
			use: { storageState: 'playwright/.auth/owner.json' }
		},
		{
			name: 'admin',
			dependencies: ['setup'],
			use: { storageState: 'playwright/.auth/admin.json' }
		},
		{
			name: 'supporter',
			dependencies: ['setup'],
			use: { storageState: 'playwright/.auth/supporter.json' }
		}
	]
});
