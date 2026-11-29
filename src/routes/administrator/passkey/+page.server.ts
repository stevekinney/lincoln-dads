import { error, redirect } from '@sveltejs/kit';
import { countPasskeys, isAdministrator } from '#lib/server/administrator.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ request, locals, setHeaders }) => {
	setHeaders({ 'cache-control': 'no-store' });
	const session = await locals.auth.api.getSession({ headers: request.headers });
	if (!session) redirect(303, '/sign-in?returnTo=%2Fadministrator%2Fpasskey');
	if (!(await isAdministrator(locals.database, session.user.id))) error(404);
	return { enrolled: (await countPasskeys(locals.database, session.user.id)) > 0 };
};
