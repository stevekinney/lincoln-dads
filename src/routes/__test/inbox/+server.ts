import { env } from 'cloudflare:workers';
import { inboxResponse } from '#lib/server/test-routes.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ request, locals }) =>
	inboxResponse({
		environment: env.APP_ENVIRONMENT,
		token: env.TEST_INBOX_TOKEN,
		request,
		get database() {
			return locals.database;
		}
	});
