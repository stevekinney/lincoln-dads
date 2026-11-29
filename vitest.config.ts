import { existsSync } from 'node:fs';
import { cloudflareTest } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

// Tests reach the database through the Hyperdrive binding. Wrangler reads the local connection
// string from the process environment or `.env`, but the Vitest plugin only sees the process
// environment, so load `.env` the same way. Values already in the environment win.
if (existsSync('.env')) process.loadEnvFile('.env');

export default defineConfig({
	plugins: [cloudflareTest({ wrangler: { configPath: './wrangler.jsonc' } })],
	test: {
		include: ['tests/**/*.test.ts']
	}
});
