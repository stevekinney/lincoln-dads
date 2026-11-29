import { fail } from '@sveltejs/kit';
import { EmailChangeError, confirmEmailChange } from '#lib/server/auth.ts';
import type { Actions, PageServerLoad } from './$types';

/** Opening the link only shows the page. The button's POST applies the change. */
export const load: PageServerLoad = ({ url, setHeaders }) => {
	setHeaders({ 'cache-control': 'no-store', 'referrer-policy': 'same-origin' });
	return { token: url.searchParams.get('token') ?? '' };
};

export const actions: Actions = {
	default: async ({ request, locals }) => {
		const form = await request.formData();
		const token = String(form.get('token') ?? '');
		if (!token) return fail(410, { error: 'token_expired' });
		try {
			await confirmEmailChange(locals.auth, locals.database, { token, headers: request.headers });
		} catch (error) {
			if (error instanceof EmailChangeError) {
				return fail(error.code === 'email_in_use' ? 409 : 410, { error: error.code });
			}
			throw error;
		}
		return { confirmed: true };
	}
};
