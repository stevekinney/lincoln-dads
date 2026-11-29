import { fail } from '@sveltejs/kit';
import { sanitizeReturnTo } from '#lib/return-to.ts';
import { requestSignIn } from '#lib/server/auth.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ url }) => ({
	returnTo: sanitizeReturnTo(url.searchParams.get('returnTo'))
});

export const actions: Actions = {
	default: async ({ request, locals }) => {
		const form = await request.formData();
		const email = String(form.get('email') ?? '').trim();
		if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail(400, { error: 'invalid_email' });
		await requestSignIn(locals.auth, {
			email,
			returnTo: String(form.get('returnTo') ?? '/'),
			headers: request.headers
		});
		// The same answer whether or not the address belongs to anyone.
		return { requested: true };
	}
};
