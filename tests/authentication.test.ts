import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';
import {
	administratorAccess,
	administratorInactivityWindowMilliseconds,
	administratorVerificationLimitMilliseconds,
	grantAdministrator,
	isVerificationCurrent,
	recordAdministratorVerification,
	resetAdministratorPasskeys
} from '#lib/server/administrator.ts';
import {
	EmailChangeError,
	confirmEmailChange,
	finishSignIn,
	requestEmailChange,
	requestSignIn,
	signInLinkLifetimeSeconds
} from '#lib/server/auth.ts';
import { isBrowserAuthRoute } from '#lib/server/auth-routes.ts';
import {
	cookieHeaders,
	createAdministrator,
	createTestAuthentication,
	latestLink,
	removeTestData,
	uniqueEmail
} from './support/authentication.ts';

const { auth, database, clock } = createTestAuthentication();
const minute = 60 * 1000;

afterEach(() => {
	vi.useRealTimers();
});

afterAll(async () => {
	await removeTestData(database);
});

async function sendLink(email: string, returnTo = '/'): Promise<string> {
	await requestSignIn(auth, { email, returnTo, headers: new Headers() });
	const link = await latestLink(database, email);
	expect(link.pathname).toBe('/sign-in/finish');
	return link.searchParams.get('token')!;
}

async function signIn(email: string): Promise<{ headers: Headers; personId: string }> {
	const token = await sendLink(email);
	const result = await finishSignIn(auth, { token, headers: new Headers() });
	if (!result.ok) throw new Error('The sign-in link was refused.');
	const person = await database
		.selectFrom('people')
		.select('id')
		.where('email', '=', email)
		.executeTakeFirstOrThrow();
	return { headers: cookieHeaders(result.headers), personId: person.id };
}

async function sessionCount(email: string): Promise<number> {
	const rows = await database
		.selectFrom('sessions')
		.innerJoin('people', 'people.id', 'sessions.userId')
		.select('sessions.id')
		.where('people.email', '=', email)
		.execute();
	return rows.length;
}

describe('the authentication schema', () => {
	it('matches what Better Auth expects', async () => {
		// `validateSchema` is on for the test instance, so the first call introspects the database.
		const context = await auth.$context;
		expect(context.options.advanced?.database?.validateSchema).toBe(true);
		await expect(
			database.selectFrom('people').select('id').limit(1).execute()
		).resolves.toBeDefined();
	});
});

describe('sign-in links', () => {
	it('redeems once, starts a session cookie and verifies the person', async () => {
		const email = uniqueEmail('redeem');
		const token = await sendLink(email, '/chapters/denver?tab=meetups');

		// Asking for the link creates nobody and no session.
		expect(
			await database.selectFrom('people').select('id').where('email', '=', email).execute()
		).toEqual([]);

		const result = await finishSignIn(auth, {
			token,
			returnTo: '/chapters/denver?tab=meetups',
			headers: new Headers()
		});
		expect(result.ok).toBe(true);
		if (!result.ok) return;
		expect(result.returnTo).toBe('/chapters/denver?tab=meetups');

		const cookies = result.headers
			.getSetCookie()
			.filter((cookie) => cookie.includes('session_token'));
		expect(cookies).toHaveLength(1);
		const attributes = cookies[0]!.split(';').map((part) => part.trim().toLowerCase());
		expect(attributes).toContain('httponly');
		expect(attributes).toContain('secure');
		expect(attributes).toContain('samesite=lax');

		const person = await database
			.selectFrom('people')
			.select(['emailVerified', 'emailVerifiedAt', 'displayName'])
			.where('email', '=', email)
			.executeTakeFirstOrThrow();
		expect(person.emailVerified).toBe(true);
		expect(person.emailVerifiedAt).toBeInstanceOf(Date);
		expect(person.displayName).toBeNull();
		expect(await sessionCount(email)).toBe(1);
	});

	it('refuses a reused link without a second session', async () => {
		const email = uniqueEmail('reused');
		const token = await sendLink(email);
		expect((await finishSignIn(auth, { token, headers: new Headers() })).ok).toBe(true);

		const second = await finishSignIn(auth, { token, headers: new Headers() });
		expect(second).toEqual({ ok: false, error: 'token_expired' });
		expect(await sessionCount(email)).toBe(1);
	});

	it('refuses a redeemed link again after the person has signed in with newer links', async () => {
		const email = uniqueEmail('replay');
		const first = await sendLink(email);
		expect((await finishSignIn(auth, { token: first, headers: new Headers() })).ok).toBe(true);
		const second = await sendLink(email);
		expect((await finishSignIn(auth, { token: second, headers: new Headers() })).ok).toBe(true);
		expect(await sessionCount(email)).toBe(2);

		expect(await finishSignIn(auth, { token: first, headers: new Headers() })).toEqual({
			ok: false,
			error: 'token_expired'
		});
		expect(await finishSignIn(auth, { token: second, headers: new Headers() })).toEqual({
			ok: false,
			error: 'token_expired'
		});
		expect(await sessionCount(email)).toBe(2);
	});

	it('refuses a link redeemed after 15 minutes without a session', async () => {
		expect(signInLinkLifetimeSeconds).toBe(15 * 60);
		const email = uniqueEmail('expired');
		const token = await sendLink(email);

		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(Date.now() + 15 * minute + 1000);
		const result = await finishSignIn(auth, { token, headers: new Headers() });
		expect(result).toEqual({ ok: false, error: 'token_expired' });
		expect(await sessionCount(email)).toBe(0);
		expect(
			await database.selectFrom('people').select('id').where('email', '=', email).execute()
		).toEqual([]);
	});

	it('still redeems a link at 14 minutes', async () => {
		const email = uniqueEmail('fourteen');
		const token = await sendLink(email);
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(Date.now() + 14 * minute);
		expect((await finishSignIn(auth, { token, headers: new Headers() })).ok).toBe(true);
	});

	it('refuses an unknown token', async () => {
		const result = await finishSignIn(auth, { token: 'not-a-token', headers: new Headers() });
		expect(result).toEqual({ ok: false, error: 'token_expired' });
	});

	it('keeps a same-origin returnTo and replaces anything else with /', async () => {
		for (const [asked, delivered] of [
			['/chapters/denver?tab=meetups', '/chapters/denver?tab=meetups'],
			['https://evil.example/phish', '/'],
			['//evil.example/phish', '/'],
			['/\\evil.example', '/']
		] as const) {
			const email = uniqueEmail('return');
			const token = await sendLink(email, asked);
			const link = await latestLink(database, email);
			expect(link.searchParams.get('returnTo') ?? '/').toBe(delivered);
			// The finish page posts whatever is in its query, so redemption sanitizes again.
			const result = await finishSignIn(auth, { token, returnTo: asked, headers: new Headers() });
			expect(result.ok && result.returnTo).toBe(delivered);
		}
	});

	it('answers the same for an address nobody has used', async () => {
		const email = uniqueEmail('unknown');
		await expect(
			requestSignIn(auth, { email: ` ${email.toUpperCase()} `, headers: new Headers() })
		).resolves.toBeUndefined();
		// It is stored in its normalized form.
		const token = (await latestLink(database, email)).searchParams.get('token')!;
		expect((await finishSignIn(auth, { token, headers: new Headers() })).ok).toBe(true);
		await expect(
			database.selectFrom('people').select('email').where('email', '=', email).executeTakeFirst()
		).resolves.toEqual({ email });
	});
});

describe('browser-reachable Better Auth routes', () => {
	it('allows the passkey ceremonies and nothing that redeems a token on GET', () => {
		expect(isBrowserAuthRoute('GET', '/api/auth/passkey/generate-authenticate-options')).toBe(true);
		expect(isBrowserAuthRoute('POST', '/api/auth/passkey/verify-authentication')).toBe(true);
		expect(isBrowserAuthRoute('GET', '/api/auth/passkey/generate-register-options')).toBe(true);
		expect(isBrowserAuthRoute('POST', '/api/auth/passkey/verify-registration')).toBe(true);

		expect(isBrowserAuthRoute('GET', '/api/auth/magic-link/verify')).toBe(false);
		expect(isBrowserAuthRoute('GET', '/api/auth/verify-email')).toBe(false);
		expect(isBrowserAuthRoute('POST', '/api/auth/sign-in/magic-link')).toBe(false);
		expect(isBrowserAuthRoute('POST', '/api/auth/change-email')).toBe(false);
		expect(isBrowserAuthRoute('POST', '/api/auth/passkey/delete-passkey')).toBe(false);
		expect(isBrowserAuthRoute('GET', '/api/auth/passkey/verify-authentication')).toBe(false);
	});
});

describe('email change', () => {
	it('changes the email only on confirmation, keeping people.id, and the new address signs in', async () => {
		const oldEmail = uniqueEmail('before');
		const newEmail = uniqueEmail('after');
		const { headers, personId } = await signIn(oldEmail);

		await requestEmailChange(auth, database, {
			personId,
			newEmail: ` ${newEmail.toUpperCase()} `,
			headers
		});

		const link = await latestLink(database, newEmail);
		expect(link.pathname).toBe('/email-change');
		// Better Auth sent nothing to the old address, and the person has not changed.
		const toOld = await database
			.selectFrom('testInbox')
			.select('id')
			.where('toAddress', '=', oldEmail)
			.execute();
		expect(toOld).toHaveLength(1); // only the sign-in link
		const before = await database
			.selectFrom('people')
			.select(['id', 'email'])
			.where('id', '=', personId)
			.executeTakeFirstOrThrow();
		expect(before.email).toBe(oldEmail);

		const token = link.searchParams.get('token')!;
		await confirmEmailChange(auth, database, { token, headers });

		const after = await database
			.selectFrom('people')
			.select(['id', 'email', 'emailVerified'])
			.where('id', '=', personId)
			.executeTakeFirstOrThrow();
		expect(after).toEqual({ id: personId, email: newEmail, emailVerified: true });

		// The new address signs in as the same person; the old one now starts a new person.
		const signedIn = await signIn(newEmail);
		expect(signedIn.personId).toBe(personId);
	});

	it('refuses a confirmation link used a second time', async () => {
		const { headers, personId } = await signIn(uniqueEmail('replay-before'));
		const newEmail = uniqueEmail('replay-after');
		await requestEmailChange(auth, database, { personId, newEmail, headers });
		const token = (await latestLink(database, newEmail)).searchParams.get('token')!;
		await confirmEmailChange(auth, database, { token, headers });
		await expect(confirmEmailChange(auth, database, { token, headers })).rejects.toMatchObject({
			code: 'token_expired'
		});
	});

	it('refuses the first link again after the address changes A to B and back to A', async () => {
		const emailA = uniqueEmail('cycle-a');
		const emailB = uniqueEmail('cycle-b');
		const { headers, personId } = await signIn(emailA);

		await requestEmailChange(auth, database, { personId, newEmail: emailB, headers });
		const firstToken = (await latestLink(database, emailB)).searchParams.get('token')!;
		await confirmEmailChange(auth, database, { token: firstToken, headers });

		await requestEmailChange(auth, database, { personId, newEmail: emailA, headers });
		const secondToken = (await latestLink(database, emailA)).searchParams.get('token')!;
		await confirmEmailChange(auth, database, { token: secondToken, headers });

		const email = () =>
			database
				.selectFrom('people')
				.select('email')
				.where('id', '=', personId)
				.executeTakeFirstOrThrow()
				.then((person) => person.email);
		expect(await email()).toBe(emailA);

		// The A to B link's old-address binding matches again, but it was already used.
		await expect(
			confirmEmailChange(auth, database, { token: firstToken, headers })
		).rejects.toMatchObject({ code: 'token_expired' });
		expect(await email()).toBe(emailA);
	});

	it('releases the claim when the confirmation fails, so the link can be retried', async () => {
		const { headers, personId } = await signIn(uniqueEmail('retry-before'));
		const target = uniqueEmail('retry-target');
		await requestEmailChange(auth, database, { personId, newEmail: target, headers });
		const token = (await latestLink(database, target)).searchParams.get('token')!;
		// Someone else takes the address, so the first attempt fails on the unique constraint.
		const taker = await signIn(target);
		await expect(confirmEmailChange(auth, database, { token, headers })).rejects.toMatchObject({
			code: 'email_in_use'
		});
		// The taker goes away; the same link now works.
		await database.deleteFrom('people').where('id', '=', taker.personId).execute();
		await confirmEmailChange(auth, database, { token, headers });
		const person = await database
			.selectFrom('people')
			.select('email')
			.where('id', '=', personId)
			.executeTakeFirstOrThrow();
		expect(person.email).toBe(target);
	});

	it('refuses a confirmation link after 24 hours', async () => {
		const { headers, personId } = await signIn(uniqueEmail('late-before'));
		const newEmail = uniqueEmail('late-after');
		await requestEmailChange(auth, database, { personId, newEmail, headers });
		const token = (await latestLink(database, newEmail)).searchParams.get('token')!;
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(Date.now() + 24 * 60 * minute + 1000);
		await expect(confirmEmailChange(auth, database, { token, headers })).rejects.toMatchObject({
			code: 'token_expired'
		});
		const person = await database
			.selectFrom('people')
			.select('email')
			.where('id', '=', personId)
			.executeTakeFirstOrThrow();
		expect(person.email).not.toBe(newEmail);
	});

	it('email in use: refuses an address another person has and changes nothing', async () => {
		const mine = uniqueEmail('mine');
		const theirs = uniqueEmail('theirs');
		const { headers, personId } = await signIn(mine);
		const other = await signIn(theirs);

		const attempt = requestEmailChange(auth, database, {
			personId,
			newEmail: theirs.toUpperCase(),
			headers
		});
		await expect(attempt).rejects.toBeInstanceOf(EmailChangeError);
		await expect(attempt).rejects.toMatchObject({ code: 'email_in_use' });

		const people = await database
			.selectFrom('people')
			.select(['id', 'email'])
			.where('id', 'in', [personId, other.personId])
			.orderBy('email')
			.execute();
		expect(people).toEqual(
			[
				{ id: personId, email: mine },
				{ id: other.personId, email: theirs }
			].sort((left, right) => left.email.localeCompare(right.email))
		);
		// No confirmation email went anywhere: `theirs` only has its own sign-in link.
		const toTheirs = await database
			.selectFrom('testInbox')
			.select('subject')
			.where('toAddress', '=', theirs)
			.execute();
		expect(toTheirs.map((row) => row.subject)).toEqual(['Finish signing in to Lincoln Dads']);
	});

	it('email in use: a race that reaches the unique constraint still reports it', async () => {
		const first = await signIn(uniqueEmail('race-first'));
		const target = uniqueEmail('race-target');
		await requestEmailChange(auth, database, {
			personId: first.personId,
			newEmail: target,
			headers: first.headers
		});
		const token = (await latestLink(database, target)).searchParams.get('token')!;
		// Someone else takes the address between the request and the confirmation.
		await signIn(target);
		await expect(
			confirmEmailChange(auth, database, { token, headers: first.headers })
		).rejects.toMatchObject({
			code: 'email_in_use'
		});
	});
});

describe('verification window', () => {
	const verifiedAt = new Date('2026-11-29T09:00:00Z');
	const after = (base: Date, minutes: number) => new Date(base.getTime() + minutes * minute);

	it('is 30 minutes and 8 hours', () => {
		expect(administratorInactivityWindowMilliseconds).toBe(30 * minute);
		expect(administratorVerificationLimitMilliseconds).toBe(8 * 60 * minute);
	});

	it('is valid 29 minutes after the last request and expired at 31', () => {
		const lastRequestAt = after(verifiedAt, 60);
		expect(isVerificationCurrent({ verifiedAt, lastRequestAt }, after(lastRequestAt, 29))).toBe(
			true
		);
		expect(isVerificationCurrent({ verifiedAt, lastRequestAt }, after(lastRequestAt, 30))).toBe(
			false
		);
		expect(isVerificationCurrent({ verifiedAt, lastRequestAt }, after(lastRequestAt, 31))).toBe(
			false
		);
	});

	it('refuses continuous activity at 8 hours and 1 minute after verification', () => {
		// A request every minute keeps the inactivity window open for the whole span.
		const at = (minutes: number) => ({ verifiedAt, lastRequestAt: after(verifiedAt, minutes - 1) });
		expect(isVerificationCurrent(at(7 * 60 + 59), after(verifiedAt, 7 * 60 + 59))).toBe(true);
		expect(isVerificationCurrent(at(8 * 60), after(verifiedAt, 8 * 60))).toBe(false);
		expect(isVerificationCurrent(at(8 * 60 + 1), after(verifiedAt, 8 * 60 + 1))).toBe(false);
	});

	it('is enforced against the database at the boundary instants', async () => {
		const { personId, sessionId } = await createAdministrator(database, 'window');
		const start = new Date('2026-11-29T09:00:00Z');
		const check = (at: Date) => administratorAccess(database, { sessionId, personId, now: at });
		const setTimestamps = (verified: Date, lastRequest: Date) =>
			database
				.updateTable('administratorVerifications')
				.set({ verifiedAt: verified, lastRequestAt: lastRequest })
				.where('sessionId', '=', sessionId)
				.execute();

		// Without a recorded verification the request is refused.
		expect(await check(start)).toBe('verification_required');
		await recordAdministratorVerification(database, { sessionId, personId, now: start });

		// 29 minutes after the last request is valid and extends the window; 31 minutes is not.
		expect(await check(after(start, 29))).toBe('verified');
		expect(await check(after(start, 29 + 29))).toBe('verified');
		expect(await check(after(start, 29 + 29 + 31))).toBe('verification_required');

		// Continuous activity: the last request came 30 seconds before the 8 hour mark, so the
		// inactivity window is open, and only the 8 hour limit can refuse the request at 8h01m.
		const justBeforeLimit = new Date(start.getTime() + 8 * 60 * minute - 30_000);
		await setTimestamps(start, justBeforeLimit);
		expect(await check(after(start, 7 * 60 + 59))).toBe('verified');
		await setTimestamps(start, justBeforeLimit);
		expect(await check(after(start, 8 * 60 + 1))).toBe('verification_required');
	});
});

describe('people.email_verified_at', () => {
	it('makes a person verified when only the timestamp is written, and unverified when cleared', async () => {
		const email = uniqueEmail('timestamp');
		const at = new Date('2026-11-01T12:00:00Z');
		const inserted = await database
			.insertInto('people')
			.values({ email, emailVerified: undefined, emailVerifiedAt: at })
			.returning(['id', 'emailVerified', 'emailVerifiedAt'])
			.executeTakeFirstOrThrow();
		expect(inserted.emailVerified).toBe(true);
		expect(inserted.emailVerifiedAt).toEqual(at);

		const cleared = await database
			.updateTable('people')
			.set({ emailVerifiedAt: null })
			.where('id', '=', inserted.id)
			.returning(['emailVerified', 'emailVerifiedAt'])
			.executeTakeFirstOrThrow();
		expect(cleared).toEqual({ emailVerified: false, emailVerifiedAt: null });

		const set = await database
			.updateTable('people')
			.set({ emailVerifiedAt: at })
			.where('id', '=', inserted.id)
			.returning(['emailVerified'])
			.executeTakeFirstOrThrow();
		expect(set.emailVerified).toBe(true);
	});

	it('still sets the timestamp when only the boolean is written, as Better Auth does', async () => {
		const email = uniqueEmail('boolean');
		const person = await database
			.insertInto('people')
			.values({ email, emailVerified: true })
			.returning(['emailVerified', 'emailVerifiedAt'])
			.executeTakeFirstOrThrow();
		expect(person.emailVerified).toBe(true);
		expect(person.emailVerifiedAt).toBeInstanceOf(Date);
	});
});

describe('passkey ceremonies need an email-link session', () => {
	const ceremony = { response: { id: 'credential-from-nowhere', response: {} } } as never;

	it('creates no session when there is none', async () => {
		const before = await database
			.selectFrom('sessions')
			.select((builder) => builder.fn.countAll<string>().as('count'))
			.executeTakeFirstOrThrow();
		await expect(
			auth.api.verifyPasskeyAuthentication({ body: ceremony, headers: new Headers() })
		).rejects.toMatchObject({ statusCode: 401 });
		await expect(
			auth.api.generatePasskeyAuthenticationOptions({ headers: new Headers() })
		).rejects.toMatchObject({ statusCode: 401 });
		const after = await database
			.selectFrom('sessions')
			.select((builder) => builder.fn.countAll<string>().as('count'))
			.executeTakeFirstOrThrow();
		expect(after.count).toBe(before.count);
	});

	it('refuses a passkey that belongs to another person', async () => {
		const owner = await createAdministrator(database, 'passkey-owner');
		const credential = await database
			.selectFrom('passkeys')
			.select('credentialId')
			.where('userId', '=', owner.personId)
			.executeTakeFirstOrThrow();
		const { headers } = await signIn(uniqueEmail('passkey-thief'));
		await expect(
			auth.api.verifyPasskeyAuthentication({
				body: { response: { id: credential.credentialId, response: {} } } as never,
				headers
			})
		).rejects.toMatchObject({ statusCode: 403 });
	});
});

describe('administrator passkeys', () => {
	async function administratorSession(label: string, passkeys: number) {
		const email = uniqueEmail(label);
		const { headers, personId } = await signIn(email);
		await grantAdministrator(database, email);
		for (let index = 0; index < passkeys; index += 1) {
			await database
				.insertInto('passkeys')
				.values({
					publicKey: 'test',
					userId: personId,
					credentialId: `credential-${crypto.randomUUID()}`,
					counter: 0,
					deviceType: 'singleDevice',
					backedUp: false,
					name: null,
					transports: null,
					aaguid: null
				})
				.execute();
		}
		const session = await database
			.selectFrom('sessions')
			.select('id')
			.where('userId', '=', personId)
			.executeTakeFirstOrThrow();
		return { email, headers, personId, sessionId: session.id };
	}

	it('refuses passkey registration to a person who is not an administrator', async () => {
		const { headers } = await signIn(uniqueEmail('member'));
		await expect(auth.api.generatePasskeyRegistrationOptions({ headers })).rejects.toMatchObject({
			statusCode: 403
		});
	});

	it('lets an administrator with no passkey start enrollment', async () => {
		const { headers } = await administratorSession('first-enrollment', 0);
		const options = await auth.api.generatePasskeyRegistrationOptions({ headers });
		expect(options.rp.id).toBe('lincoln-dads.test');
		expect(options.authenticatorSelection?.userVerification).toBe('required');
	});

	it('requires a current verification to add a second passkey', async () => {
		const { headers, personId, sessionId } = await administratorSession('second-passkey', 1);
		await expect(auth.api.generatePasskeyRegistrationOptions({ headers })).rejects.toMatchObject({
			statusCode: 403
		});
		clock.now = new Date();
		await recordAdministratorVerification(database, { sessionId, personId, now: clock.now });
		await expect(auth.api.generatePasskeyRegistrationOptions({ headers })).resolves.toBeDefined();
		// The verification lapses like any other.
		clock.now = new Date(clock.now.getTime() + 31 * minute);
		await expect(auth.api.generatePasskeyRegistrationOptions({ headers })).rejects.toMatchObject({
			statusCode: 403
		});
		clock.now = new Date();
	});

	it('grants the role without a passkey and is idempotent', async () => {
		const email = uniqueEmail('grant');
		const first = await grantAdministrator(database, ` ${email.toUpperCase()} `);
		expect(first).toMatchObject({ created: true, alreadyAdministrator: false });
		const person = await database
			.selectFrom('people')
			.select(['email', 'emailVerifiedAt'])
			.where('id', '=', first.personId)
			.executeTakeFirstOrThrow();
		expect(person.email).toBe(email);
		expect(person.emailVerifiedAt).toBeInstanceOf(Date);

		const second = await grantAdministrator(database, email);
		expect(second).toMatchObject({
			personId: first.personId,
			created: false,
			alreadyAdministrator: true
		});
	});

	it('reset deletes the passkeys and ends the sessions, including their verification', async () => {
		const { headers, email, personId, sessionId } = await administratorSession('reset', 2);
		await recordAdministratorVerification(database, { sessionId, personId, now: new Date() });
		expect(await auth.api.getSession({ headers })).not.toBeNull();

		const result = await resetAdministratorPasskeys(database, email);
		expect(result).toEqual({ personId, passkeysDeleted: 2, sessionsEnded: 1 });

		expect(await auth.api.getSession({ headers })).toBeNull();
		const remaining = await database
			.selectFrom('passkeys')
			.select('id')
			.where('userId', '=', personId)
			.execute();
		expect(remaining).toEqual([]);
		const verifications = await database
			.selectFrom('administratorVerifications')
			.select('sessionId')
			.where('personId', '=', personId)
			.execute();
		expect(verifications).toEqual([]);
	});

	it('reset refuses an address nobody has', async () => {
		await expect(resetAdministratorPasskeys(database, uniqueEmail('nobody'))).rejects.toThrow(
			/No person has the email/
		);
	});
});
