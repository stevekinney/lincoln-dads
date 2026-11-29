import { betterAuth, type BetterAuthPlugin } from 'better-auth';
import { APIError, createAuthMiddleware, getSessionFromCtx, isAPIError } from 'better-auth/api';
import { magicLink } from 'better-auth/plugins/magic-link';
import { passkey } from '@better-auth/passkey';
import { normalizeEmail } from '#lib/email-address.ts';
import { sanitizeReturnTo } from '#lib/return-to.ts';
import {
	administratorAccess,
	countPasskeys,
	isAdministrator,
	recordAdministratorVerification
} from '#lib/server/administrator.ts';
import type { Database } from '#lib/server/database.ts';
import type { SendAuthenticationEmail } from '#lib/server/capture-inbox.ts';

/** A sign-in link works once and for this long. */
export const signInLinkLifetimeSeconds = 15 * 60;
/** An email-change link works for 24 hours (contract). Its binding to the old address makes it single use. */
export const emailChangeLinkLifetimeSeconds = 24 * 60 * 60;

export type AuthOptions = {
	database: Database;
	/** The public origin, such as `https://lincoln-dads-preview.lostgradient.workers.dev`. */
	origin: string;
	secret: string;
	sendEmail: SendAuthenticationEmail;
	/** Plugins that must run after Better Auth's own, such as `sveltekitCookies`. */
	extraPlugins?: BetterAuthPlugin[];
	/** Check the database against Better Auth's schema on first use. Tests turn this on. */
	validateSchema?: boolean;
	/** The clock for administrator verification. Tests replace it. */
	now?: () => Date;
};

/**
 * A passkey is an additional administrator check on an existing email-link session, never a way
 * to sign in on its own. Better Auth's passkey ceremonies would otherwise create a session from
 * nothing, so these hooks add the administrator rules:
 *
 * - every passkey ceremony needs a signed-in session, and the passkey must belong to its person;
 * - only an administrator may register a passkey, and a second one needs a current verification;
 * - verifying replaces the session Better Auth just minted for the same person: the earlier
 *   session ends and the verification is recorded against the new one.
 */
function administratorPasskeys({
	database,
	now
}: {
	database: Database;
	now: () => Date;
}): BetterAuthPlugin {
	const isRegistration = (path: string | undefined) =>
		path === '/passkey/generate-register-options' || path === '/passkey/verify-registration';
	const isAuthentication = (path: string | undefined) =>
		path === '/passkey/generate-authenticate-options' || path === '/passkey/verify-authentication';
	return {
		id: 'administrator-passkeys',
		hooks: {
			before: [
				{
					matcher: (context) => isAuthentication(context.path),
					handler: createAuthMiddleware(async (context) => {
						const session = await getSessionFromCtx(context);
						if (!session) {
							throw new APIError('UNAUTHORIZED', { message: 'Sign in with an email link first.' });
						}
						const credentialId = (context.body as { response?: { id?: unknown } } | undefined)
							?.response?.id;
						if (typeof credentialId !== 'string') return;
						const passkey = await database
							.selectFrom('passkeys')
							.select('userId')
							.where('credentialId', '=', credentialId)
							.executeTakeFirst();
						if (passkey && passkey.userId !== session.user.id) {
							throw new APIError('FORBIDDEN', { message: 'That passkey is not yours.' });
						}
					})
				},
				{
					matcher: (context) => isRegistration(context.path),
					handler: createAuthMiddleware(async (context) => {
						const session = await getSessionFromCtx(context);
						// Without a session the endpoint itself answers 401.
						if (!session) return;
						const personId = session.user.id;
						if (!(await isAdministrator(database, personId))) {
							throw new APIError('FORBIDDEN', { message: 'Only administrators enroll passkeys.' });
						}
						if ((await countPasskeys(database, personId)) === 0) return;
						const access = await administratorAccess(database, {
							sessionId: session.session.id,
							personId,
							now: now()
						});
						if (access !== 'verified') {
							throw new APIError('FORBIDDEN', {
								message: 'Verify with a passkey before adding another.'
							});
						}
					})
				}
			],
			after: [
				{
					matcher: (context) => context.path === '/passkey/verify-authentication',
					handler: createAuthMiddleware(async (context) => {
						const created = context.context.newSession;
						if (!created) return;
						const earlierToken = await context.getSignedCookie(
							context.context.authCookies.sessionToken.name,
							context.context.secret
						);
						if (earlierToken && earlierToken !== created.session.token) {
							await context.context.internalAdapter.deleteSession(earlierToken);
						}
						if (!(await isAdministrator(database, created.user.id))) return;
						await recordAdministratorVerification(database, {
							sessionId: created.session.id,
							personId: created.user.id,
							now: now()
						});
					})
				}
			]
		}
	};
}

export function createAuth(options: AuthOptions) {
	const {
		database,
		origin,
		secret,
		sendEmail,
		extraPlugins = [],
		validateSchema = false
	} = options;
	const now = options.now ?? (() => new Date());
	const relyingPartyId = new URL(origin).hostname;

	return betterAuth({
		appName: 'Lincoln Dads',
		baseURL: origin,
		secret,
		database: { db: database, type: 'postgres' },
		advanced: { database: { generateId: 'uuid', validateSchema } },
		// Requests are rate limited by Cloudflare, and Better Auth's default store is per isolate.
		rateLimit: { enabled: false },
		user: {
			modelName: 'people',
			fields: { name: 'displayName' },
			changeEmail: { enabled: true }
		},
		session: { modelName: 'sessions' },
		account: { modelName: 'accounts' },
		verification: { modelName: 'verifications' },
		emailVerification: {
			expiresIn: emailChangeLinkLifetimeSeconds,
			// With no `sendChangeEmailConfirmation`, a verified person's change request sends this
			// message to the new address only, and the old address keeps working until it is used.
			sendVerificationEmail: async ({ user, token }) => {
				const link = new URL('/email-change', origin);
				link.searchParams.set('token', token);
				await sendEmail({
					to: user.email,
					subject: 'Confirm your new email address',
					text: `Confirm this address as your Lincoln Dads email:\n\n${link}\n`
				});
			}
		},
		plugins: [
			magicLink({
				expiresIn: signInLinkLifetimeSeconds,
				storeToken: 'hashed',
				// Better Auth's own link redeems on GET, which a mail scanner would trigger. The
				// email carries a link to our page instead, and only its POST redeems the token.
				sendMagicLink: async ({ email, token, metadata }) => {
					const link = new URL('/sign-in/finish', origin);
					link.searchParams.set('token', token);
					const returnTo = sanitizeReturnTo(metadata?.returnTo);
					if (returnTo !== '/') link.searchParams.set('returnTo', returnTo);
					await sendEmail({
						to: email,
						subject: 'Finish signing in to Lincoln Dads',
						text: `Finish signing in:\n\n${link}\n\nThe link works once and expires in 15 minutes.\n`
					});
				}
			}),
			passkey({
				rpID: relyingPartyId,
				rpName: 'Lincoln Dads',
				origin,
				authenticatorSelection: { residentKey: 'preferred', userVerification: 'required' },
				schema: { passkey: { modelName: 'passkeys', fields: { credentialID: 'credentialId' } } }
			}),
			administratorPasskeys({ database, now }),
			...extraPlugins
		]
	});
}

export type Auth = ReturnType<typeof createAuth>;

export type FinishSignInResult =
	{ ok: true; returnTo: string; headers: Headers } | { ok: false; error: 'token_expired' };

/** Sends the sign-in link. It answers the same whether or not the address belongs to anyone. */
export async function requestSignIn(
	auth: Auth,
	input: { email: string; returnTo?: string | null; headers: Headers }
): Promise<void> {
	await auth.api.signInMagicLink({
		body: {
			email: normalizeEmail(input.email),
			metadata: { returnTo: sanitizeReturnTo(input.returnTo) }
		},
		headers: input.headers
	});
}

function redirectError(error: unknown): string | null {
	if (!isAPIError(error)) return null;
	const location = new Headers(error.headers).get('location');
	return location ? new URL(location, 'https://redirect.invalid').searchParams.get('error') : null;
}

/**
 * Redeems a sign-in token. Call it only from a POST. Better Auth consumes the token once and
 * deletes expired ones, so a used, an expired and an unknown link all come back as
 * `token_expired`, which renders the "link expired" state. The headers carry the session cookie.
 */
export async function finishSignIn(
	auth: Auth,
	input: { token: string; returnTo?: string | null; headers: Headers }
): Promise<FinishSignInResult> {
	try {
		const result = await auth.api.magicLinkVerify({
			query: { token: input.token },
			headers: input.headers,
			returnHeaders: true
		});
		return { ok: true, returnTo: sanitizeReturnTo(input.returnTo), headers: result.headers };
	} catch (error) {
		if (redirectError(error) === 'INVALID_TOKEN') return { ok: false, error: 'token_expired' };
		throw error;
	}
}

export type EmailChangeErrorCode = 'email_in_use' | 'token_expired' | 'not_signed_in';

export class EmailChangeError extends Error {
	readonly code: EmailChangeErrorCode;
	constructor(code: EmailChangeErrorCode) {
		super(code);
		this.name = 'EmailChangeError';
		this.code = code;
	}
}

/**
 * Sends a verification to the new address. The person's email changes only when
 * `confirmEmailChange` succeeds. Better Auth answers success for a taken address so that it
 * cannot be used to probe for members; the contract for signed-in people is a visible
 * `email_in_use`, so the check is ours.
 */
export async function requestEmailChange(
	auth: Auth,
	database: Database,
	input: { personId: string; newEmail: string; headers: Headers }
): Promise<void> {
	const session = await auth.api.getSession({ headers: input.headers });
	if (!session || session.user.id !== input.personId) throw new EmailChangeError('not_signed_in');
	const newEmail = normalizeEmail(input.newEmail);
	const taken = await database
		.selectFrom('people')
		.select('id')
		.where('email', '=', newEmail)
		.executeTakeFirst();
	if (taken) throw new EmailChangeError('email_in_use');
	await auth.api.changeEmail({ body: { newEmail }, headers: input.headers });
}

async function sha256Base64Url(value: string): Promise<string> {
	const digest = new Uint8Array(
		await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
	);
	return btoa(String.fromCharCode(...digest))
		.replaceAll('+', '-')
		.replaceAll('/', '_')
		.replaceAll('=', '');
}

/**
 * Applies an email change. Call it only from a POST. The token is a signed value bound to the
 * old address, which alone would let A to B, B to A and then the first link redeem again, so the
 * token's hash is claimed first in `consumed_email_change_tokens` (a primary key makes the claim
 * atomic) and a token already claimed is refused. A failed attempt releases its claim. An
 * expired, used or unknown token comes back as `token_expired`.
 */
export async function confirmEmailChange(
	auth: Auth,
	database: Database,
	input: { token: string; headers: Headers }
): Promise<void> {
	const tokenHash = await sha256Base64Url(input.token);
	await database
		.deleteFrom('consumedEmailChangeTokens')
		.where('consumedAt', '<', new Date(Date.now() - 2 * emailChangeLinkLifetimeSeconds * 1000))
		.execute();
	const claim = await database
		.insertInto('consumedEmailChangeTokens')
		.values({ tokenHash })
		.onConflict((conflict) => conflict.column('tokenHash').doNothing())
		.returning('tokenHash')
		.executeTakeFirst();
	if (!claim) throw new EmailChangeError('token_expired');
	try {
		await auth.api.verifyEmail({ query: { token: input.token }, headers: input.headers });
	} catch (error) {
		await database
			.deleteFrom('consumedEmailChangeTokens')
			.where('tokenHash', '=', tokenHash)
			.execute();
		if (isAPIError(error)) throw new EmailChangeError('token_expired');
		// The unique constraint on `people.email` is the last line of defense for a race.
		if (typeof error === 'object' && error !== null && 'code' in error && error.code === '23505') {
			throw new EmailChangeError('email_in_use');
		}
		throw error;
	}
}
