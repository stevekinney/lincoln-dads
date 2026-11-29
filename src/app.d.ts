// Bindings come from `cloudflare:workers` and are typed by `worker-configuration.d.ts`
// (regenerate it with `npm run types` after changing `wrangler.jsonc`).
import type { Auth } from '#lib/server/auth.ts';
import type { Database } from '#lib/server/database.ts';

declare global {
	namespace App {
		interface Locals {
			/** Opened on first use and closed when the request ends. */
			readonly database: Database;
			/** Better Auth over `database`. Sessions come from `auth.api.getSession`. */
			readonly auth: Auth;
		}
	}
}

export {};
