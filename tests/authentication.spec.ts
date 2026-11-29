import { expect, test } from '@playwright/test';
import {
	addVirtualAuthenticator,
	finishSignInInBrowser,
	inboxFor,
	isHttps,
	linkFor,
	openDatabase,
	requestSignInLink,
	runOwnerCommand,
	signInInBrowser,
	signInTokenIdentifier,
	uniqueEmail
} from './support/end-to-end.ts';

const database = openDatabase();
/** Every `/__test` route needs the secret header. */
const testHeaders = { 'x-test-inbox-token': process.env.TEST_INBOX_TOKEN ?? '' };

test.afterAll(async () => {
	await database.destroy();
});

async function sessionCount(email: string): Promise<number> {
	const rows = await database
		.selectFrom('sessions')
		.innerJoin('people', 'people.id', 'sessions.userId')
		.select('sessions.id')
		.where('people.email', '=', email)
		.execute();
	return rows.length;
}

async function personId(email: string): Promise<string | undefined> {
	const person = await database
		.selectFrom('people')
		.select('id')
		.where('email', '=', email)
		.executeTakeFirst();
	return person?.id;
}

/** A session cookie line from a response, with the value removed so it can be recorded. */
function redactedSessionCookies(headers: { name: string; value: string }[]): string[] {
	return headers
		.filter((header) => header.name.toLowerCase() === 'set-cookie')
		.map((header) => header.value)
		.filter((cookie) => cookie.includes('session_token'))
		.map((cookie) => cookie.replace(/(session_token=)[^;]*/, '$1<redacted>'));
}

test.describe('sign-in links', () => {
	test('scanner: a plain GET leaves the link unredeemed and only the POST sets the session cookie', async ({
		page,
		request,
		baseURL
	}) => {
		const email = uniqueEmail('scanner');
		const returnTo = '/chapters/drinking-lincoln-dads?tab=meetups';
		await requestSignInLink(page, email, returnTo);
		const link = await linkFor(request, email);
		const token = new URL(link).searchParams.get('token')!;
		expect(new URL(link).pathname).toBe('/sign-in/finish');

		// A mail scanner fetches the link, with no cookies, before the recipient does.
		const scan = await request.get(link);
		expect(scan.status()).toBe(200);
		expect(await scan.text()).toContain('Finish signing in');
		expect(
			scan.headersArray().filter((header) => header.name.toLowerCase() === 'set-cookie')
		).toEqual([]);
		// Better Auth's own link would redeem on GET, so it is not reachable at all.
		const direct = await request.get(`/api/auth/magic-link/verify?token=${token}`);
		expect(direct.status()).toBe(404);
		expect(await personId(email)).toBeUndefined();
		expect(await sessionCount(email)).toBe(0);

		// The recipient's browser still redeems the same link, which proves the scan consumed nothing.
		await page.goto(link);
		const posted = page.waitForResponse(
			(response) =>
				response.url().includes('/sign-in/finish') && response.request().method() === 'POST'
		);
		await page.getByRole('button', { name: 'Finish signing in' }).click();
		const response = await posted;
		const cookies = redactedSessionCookies(await response.headersArray());
		expect(cookies).toHaveLength(1);
		const attributes = cookies[0]!.split(';').map((part) => part.trim().toLowerCase());
		expect(attributes).toContain('httponly');
		expect(attributes).toContain('samesite=lax');
		if (isHttps(baseURL)) expect(attributes).toContain('secure');
		test.info().annotations.push({ type: 'set-cookie', description: cookies[0] });
		console.log(`Set-Cookie on the POST (${baseURL}): ${cookies[0]}`);

		// The returnTo survived the round trip.
		await page.waitForURL((url) => url.pathname + url.search === returnTo);
		expect(await sessionCount(email)).toBe(1);
	});

	test('returnTo: an absolute or protocol-relative address is replaced by /', async ({
		page,
		request
	}) => {
		for (const hostile of ['https://evil.example/phish', '//evil.example/phish']) {
			const email = uniqueEmail('hostile');
			await requestSignInLink(page, email, hostile);
			const link = await linkFor(request, email);
			expect(new URL(link).searchParams.get('returnTo')).toBeNull();
			await finishSignInInBrowser(page, link);
			await page.waitForURL((url) => url.pathname === '/' && url.origin === new URL(link).origin);
		}
	});

	test('reused link renders the expired state without a session', async ({
		browser,
		page,
		request
	}) => {
		const email = uniqueEmail('reuse');
		await requestSignInLink(page, email);
		const link = await linkFor(request, email);
		await finishSignInInBrowser(page, link);
		await page.waitForURL((url) => url.pathname === '/');
		expect(await sessionCount(email)).toBe(1);

		const second = await browser.newContext();
		const secondPage = await second.newPage();
		await finishSignInInBrowser(secondPage, link);
		await expect(secondPage.getByRole('heading', { name: 'This link has expired' })).toBeVisible();
		expect(await second.cookies()).toEqual([]);
		expect(await sessionCount(email)).toBe(1);
		await second.close();
	});

	test('expired link renders the expired state without a session', async ({ page, request }) => {
		const email = uniqueEmail('expiry');
		await requestSignInLink(page, email);
		const link = await linkFor(request, email);
		const token = new URL(link).searchParams.get('token')!;

		// The Worker's clock cannot be moved, so push the stored expiry 15 minutes into the past.
		const aged = await database
			.updateTable('verifications')
			.set({ expiresAt: new Date(Date.now() - 1000) })
			.where('identifier', '=', signInTokenIdentifier(token))
			.returning('id')
			.execute();
		expect(aged).toHaveLength(1);

		await finishSignInInBrowser(page, link);
		await expect(page.getByRole('heading', { name: 'This link has expired' })).toBeVisible();
		expect(await page.context().cookies()).toEqual([]);
		expect(await sessionCount(email)).toBe(0);
		expect(await personId(email)).toBeUndefined();
	});
});

test.describe('email change', () => {
	test('email change keeps the email until the new address confirms by POST', async ({
		page,
		request,
		browser
	}) => {
		const oldEmail = uniqueEmail('change-before');
		const newEmail = uniqueEmail('change-after');
		await signInInBrowser(page, oldEmail);
		const id = (await personId(oldEmail))!;

		await page.getByLabel('New email').fill(newEmail);
		await page.getByRole('button', { name: 'Send confirmation' }).click();
		await expect(page.getByText('Check the new address')).toBeVisible();
		const link = await linkFor(request, newEmail);
		expect(new URL(link).pathname).toBe('/email-change');
		// Only the new address received it.
		expect((await inboxFor(request, oldEmail)).map((message) => message.subject)).toEqual([
			'Finish signing in to Lincoln Dads'
		]);

		// A scanner opening the link changes nothing.
		expect((await request.get(link)).status()).toBe(200);
		const direct = await request.get(
			`/api/auth/verify-email?token=${new URL(link).searchParams.get('token')}`
		);
		expect(direct.status()).toBe(404);
		expect(await personId(oldEmail)).toBe(id);
		expect(await personId(newEmail)).toBeUndefined();

		// Confirming by POST changes the address and keeps the person.
		await page.goto(link);
		await page.getByRole('button', { name: 'Confirm new email' }).click();
		await expect(page.getByRole('heading', { name: 'Email changed' })).toBeVisible();
		expect(await personId(newEmail)).toBe(id);
		expect(await personId(oldEmail)).toBeUndefined();

		// The new address signs in as the same person.
		const fresh = await browser.newContext();
		const freshPage = await fresh.newPage();
		await signInInBrowser(freshPage, newEmail);
		await expect(freshPage.getByTestId('current-email')).toHaveText(newEmail);
		expect(await personId(newEmail)).toBe(id);
		await fresh.close();
	});

	test('email change to an address another person uses shows email_in_use and changes nothing', async ({
		page,
		browser
	}) => {
		const mine = uniqueEmail('change-mine');
		const theirs = uniqueEmail('change-theirs');
		const other = await browser.newContext();
		await signInInBrowser(await other.newPage(), theirs);
		await other.close();
		await signInInBrowser(page, mine);

		await page.getByLabel('New email').fill(theirs);
		await page.getByRole('button', { name: 'Send confirmation' }).click();
		await expect(page.getByRole('alert')).toContainText('email_in_use');
		await expect(page.getByTestId('current-email')).toHaveText(mine);
		expect(await personId(mine)).toBeDefined();
	});
});

test.describe('administrators', () => {
	test('passkey enrollment and verification work with a virtual authenticator', async ({
		page,
		browser
	}) => {
		const email = uniqueEmail('passkey-admin');
		await signInInBrowser(page, email);
		const id = (await personId(email))!;
		await runOwnerCommand('admin:grant', email);

		const route = (target: typeof page) =>
			target.request.get('/__test/administrator', { maxRedirects: 0, headers: testHeaders });

		// First administrator request: redirected to passkey enrollment.
		const first = await route(page);
		expect(first.status()).toBe(303);
		expect(first.headers().location).toBe('/admin/passkey');

		await addVirtualAuthenticator(page);
		await page.goto('/admin/passkey');
		await expect(page.getByTestId('passkey-status')).toHaveAttribute('data-hydrated', 'true');
		await page.getByRole('button', { name: 'Enroll a passkey' }).click();
		await expect(page.getByTestId('passkey-status')).toHaveText('enrolled');
		const enrolled = await database
			.selectFrom('passkeys')
			.select(['id', 'deviceType', 'transports'])
			.where('userId', '=', id)
			.execute();
		expect(enrolled).toHaveLength(1);

		// Enrolled but not yet verified: refused.
		const unverified = await route(page);
		expect(unverified.status()).toBe(403);
		expect(await unverified.json()).toEqual({ error: 'passkey_verification_required' });

		// Verified: allowed right away.
		await page.getByRole('button', { name: 'Verify with passkey' }).click();
		await expect(page.getByTestId('passkey-status')).toHaveText('verified');
		const verified = await route(page);
		expect(verified.status()).toBe(200);
		expect(await verified.json()).toEqual({ administrator: true, personId: id });

		// A second sign-in of the same administrator, by email alone, is not verified.
		const other = await browser.newContext();
		const otherPage = await other.newPage();
		await signInInBrowser(otherPage, email);
		expect((await route(otherPage)).status()).toBe(403);
		await other.close();

		// A member who is not an administrator learns nothing: 404.
		const member = await browser.newContext();
		const memberPage = await member.newPage();
		await signInInBrowser(memberPage, uniqueEmail('passkey-member'));
		expect((await route(memberPage)).status()).toBe(404);
		// A signed-out request is a 404 as well.
		const anonymous = await page.context().browser()!.newContext();
		expect(
			(
				await anonymous.request.get('/__test/administrator', {
					maxRedirects: 0,
					headers: testHeaders
				})
			).status()
		).toBe(404);
		await anonymous.close();
		await member.close();
	});

	test('administrator grant redirects to enrollment, and reset refuses earlier sessions', async ({
		page
	}) => {
		const email = 'admin-test@lincolndads.test';
		// Start clean: the address is reused across runs.
		await database.deleteFrom('people').where('email', '=', email).execute();

		await signInInBrowser(page, email);
		const id = (await personId(email))!;
		const route = () =>
			page.request.get('/__test/administrator', { maxRedirects: 0, headers: testHeaders });
		// Signed in but not yet an administrator.
		expect((await route()).status()).toBe(404);

		const granted = await runOwnerCommand('admin:grant', email);
		console.log(`npm run admin:grant -- ${email}\n${granted}`);
		expect(granted).toContain(`Granted the administrator role to ${email}`);
		const redirect = await route();
		expect(redirect.status()).toBe(303);
		expect(redirect.headers().location).toBe('/admin/passkey');

		// Enroll and verify, so reset has a passkey and a verified session to remove.
		await addVirtualAuthenticator(page);
		await page.goto('/admin/passkey');
		await expect(page.getByTestId('passkey-status')).toHaveAttribute('data-hydrated', 'true');
		await page.getByRole('button', { name: 'Enroll a passkey' }).click();
		await expect(page.getByTestId('passkey-status')).toHaveText('enrolled');
		await page.getByRole('button', { name: 'Verify with passkey' }).click();
		await expect(page.getByTestId('passkey-status')).toHaveText('verified');
		expect((await route()).status()).toBe(200);
		const [{ before }] = await database
			.selectFrom('passkeys')
			.select((builder) => builder.fn.countAll<string>().as('before'))
			.where('userId', '=', id)
			.execute();
		expect(Number(before)).toBe(1);

		const reset = await runOwnerCommand('admin:reset-passkeys', email);
		console.log(`npm run admin:reset-passkeys -- ${email}\n${reset}`);
		expect(reset).toContain('Deleted 1 passkey(s)');

		// The session from before the reset is refused, and the person has no passkeys.
		expect((await route()).status()).toBe(404);
		const [{ after }] = await database
			.selectFrom('passkeys')
			.select((builder) => builder.fn.countAll<string>().as('after'))
			.where('userId', '=', id)
			.execute();
		console.log(`passkeys for ${email} after reset: ${after}`);
		expect(Number(after)).toBe(0);
		expect(await sessionCount(email)).toBe(0);

		// The role stays: a new session is sent to enrollment again.
		const fresh = await page.context().browser()!.newContext();
		const freshPage = await fresh.newPage();
		await signInInBrowser(freshPage, email);
		const again = await freshPage.request.get('/__test/administrator', {
			maxRedirects: 0,
			headers: testHeaders
		});
		expect(again.status()).toBe(303);
		await fresh.close();
	});
});
