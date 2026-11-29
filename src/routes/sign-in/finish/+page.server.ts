import { fail, redirect } from '@sveltejs/kit';
import { sanitizeReturnTo } from '#lib/return-to.ts';
import { finishSignIn } from '#lib/server/auth.ts';
import type { Actions, PageServerLoad } from './$types';

/**
 * Opening the link only shows the page, so a mail scanner that fetches it consumes nothing.
 * The token is redeemed by the button's POST.
 */
export const load: PageServerLoad = ({ url, setHeaders }) => {
	setHeaders({ 'cache-control': 'no-store', 'referrer-policy': 'same-origin' });
	return {
		token: url.searchParams.get('token') ?? '',
		returnTo: sanitizeReturnTo(url.searchParams.get('returnTo'))
	};
};

export const actions: Actions = {
	default: async ({ request, locals }) => {
		const form = await request.formData();
		const token = String(form.get('token') ?? '');
		if (!token) return fail(410, { expired: true });
		const result = await finishSignIn(locals.auth, {
			token,
			returnTo: String(form.get('returnTo') ?? '/'),
			headers: request.headers
		});
		if (!result.ok) return fail(410, { expired: true });
		redirect(303, result.returnTo);
	}
};
