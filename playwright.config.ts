import { existsSync } from 'node:fs';
import { defineConfig } from '@playwright/test';

// The tests read the database and the inbox token directly. Load the same ignored files
// `wrangler dev` uses; values already in the environment win, which is how the preview run
// supplies its own `DATABASE_URL` and `TEST_INBOX_TOKEN`.
for (const file of ['.dev.vars', '.env']) {
	if (existsSync(file)) process.loadEnvFile(file);
}

/** Set `PLAYWRIGHT_BASE_URL` to run against a deployed Worker instead of a local one. */
const deployedBaseUrl = process.env.PLAYWRIGHT_BASE_URL;

export default defineConfig({
	testDir: 'tests',
	testMatch: '**/*.spec.ts',
	webServer: deployedBaseUrl
		? undefined
		: {
				command: 'npm run build && npx wrangler dev --port 4173',
				port: 4173,
				reuseExistingServer: !process.env.CI
			},
	use: { baseURL: deployedBaseUrl ?? 'http://localhost:4173' }
});
