import { env } from 'cloudflare:workers';
import { isTestEnvironment, administratorTestResponse } from '#lib/server/test-routes.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ request, locals }) => {
	// Outside preview and development nothing below this line runs, not even the session read.
	const session = isTestEnvironment(env.APP_ENVIRONMENT)
		? await locals.auth.api.getSession({ headers: request.headers })
		: null;
	return administratorTestResponse({
		environment: env.APP_ENVIRONMENT,
		database: locals.database,
		session: session ? { sessionId: session.session.id, personId: session.user.id } : null,
		now: new Date()
	});
};
