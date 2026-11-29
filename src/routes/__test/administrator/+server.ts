import { env } from 'cloudflare:workers';
import { administratorTestResponse, isTestRequestAllowed } from '#lib/server/test-routes.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ request, locals }) => {
	const guard = { environment: env.APP_ENVIRONMENT, token: env.TEST_INBOX_TOKEN, request };
	// Unless the guard passes, nothing below runs, not even the session read.
	const session = (await isTestRequestAllowed(guard))
		? await locals.auth.api.getSession({ headers: request.headers })
		: null;
	return administratorTestResponse({
		...guard,
		database: locals.database,
		session: session ? { sessionId: session.session.id, personId: session.user.id } : null,
		now: new Date()
	});
};
