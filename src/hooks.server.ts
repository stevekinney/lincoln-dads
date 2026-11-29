import { env, waitUntil } from 'cloudflare:workers';
import type { Handle } from '@sveltejs/kit/hooks';
import { getRequestEvent } from '$app/server';
import { sveltekitCookies } from 'better-auth/svelte-kit';
import { createAuth, type Auth } from '#lib/server/auth.ts';
import { isAuthPath, isBrowserAuthRoute } from '#lib/server/auth-routes.ts';
import { createDatabase, type Database } from '#lib/server/database.ts';
import { createCaptureInboxSender } from '#lib/server/capture-inbox.ts';

export const handle: Handle = async ({ event, resolve }) => {
	let database: Database | undefined;
	let auth: Auth | undefined;

	// Neither exists until a route asks, so pages that touch no data open no connection.
	Object.defineProperties(event.locals, {
		database: {
			get: () => (database ??= createDatabase(env.HYPERDRIVE.connectionString))
		},
		auth: {
			get: () =>
				(auth ??= createAuth({
					database: event.locals.database,
					origin: env.APP_ORIGIN,
					secret: env.BETTER_AUTH_SECRET,
					sendEmail: createCaptureInboxSender(event.locals.database, env.APP_ENVIRONMENT),
					extraPlugins: [sveltekitCookies(getRequestEvent)]
				}))
		}
	});

	try {
		const { pathname } = event.url;
		if (isAuthPath(pathname)) {
			if (!isBrowserAuthRoute(event.request.method, pathname)) {
				return new Response(null, { status: 404 });
			}
			return await event.locals.auth.handler(event.request);
		}
		return await resolve(event);
	} finally {
		if (database) waitUntil(database.destroy());
	}
};
