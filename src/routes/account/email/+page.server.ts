import { fail, redirect } from '@sveltejs/kit';
import { EmailChangeError, requestEmailChange } from '#lib/server/auth.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ request, locals }) => {
	const session = await locals.auth.api.getSession({ headers: request.headers });
	if (!session) redirect(303, '/sign-in?returnTo=%2Faccount%2Femail');
	return { email: session.user.email };
};

export const actions: Actions = {
	default: async ({ request, locals }) => {
		const session = await locals.auth.api.getSession({ headers: request.headers });
		if (!session) redirect(303, '/sign-in?returnTo=%2Faccount%2Femail');
		const form = await request.formData();
		const newEmail = String(form.get('newEmail') ?? '').trim();
		if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) return fail(400, { error: 'invalid_email' });
		try {
			await requestEmailChange(locals.auth, locals.database, {
				personId: session.user.id,
				newEmail,
				headers: request.headers
			});
		} catch (error) {
			if (error instanceof EmailChangeError && error.code === 'email_in_use') {
				return fail(409, { error: 'email_in_use' });
			}
			throw error;
		}
		return { requested: true };
	}
};
