import { env, waitUntil } from 'cloudflare:workers';
import { createDatabase, healthResponse } from '#lib/server/database.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async () => {
	const database = createDatabase(env.HYPERDRIVE.connectionString);
	try {
		return await healthResponse(database);
	} finally {
		waitUntil(database.destroy());
	}
};
