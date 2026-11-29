import { env } from 'cloudflare:workers';
import { createAuth, type Auth } from '#lib/server/auth.ts';
import { createDatabase, type Database } from '#lib/server/database.ts';
import { createCaptureEmailSender } from '#lib/server/email.ts';

/** A random value with enough entropy that Better Auth does not warn about the secret. */
export function randomSecret(): string {
	return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))));
}

export const testOrigin = 'https://lincoln-dads.test';

const usedEmails: string[] = [];

/** A recipient no other test uses, so tests share the development database without clashing. */
export function uniqueEmail(label: string): string {
	const email = `${label}-${crypto.randomUUID().slice(0, 8)}@lincolndads.test`;
	usedEmails.push(email);
	return email;
}

/** Deletes the people and captured emails the tests created. Sessions and passkeys cascade. */
export async function removeTestData(database: Database): Promise<void> {
	if (usedEmails.length === 0) return;
	await database.deleteFrom('people').where('email', 'in', usedEmails).execute();
	await database.deleteFrom('testInbox').where('toAddress', 'in', usedEmails).execute();
}

export type TestAuthentication = {
	database: Database;
	auth: Auth;
	/** The current time for administrator verification. Tests move it. */
	clock: { now: Date };
};

export function createTestAuthentication(): TestAuthentication {
	const database = createDatabase(env.HYPERDRIVE.connectionString);
	const clock = { now: new Date() };
	const auth = createAuth({
		database,
		origin: testOrigin,
		secret: randomSecret(),
		sendEmail: createCaptureEmailSender(database, 'development'),
		validateSchema: true,
		now: () => clock.now
	});
	return { database, auth, clock };
}

/** The link in the latest email captured for `to`. */
export async function latestLink(database: Database, to: string): Promise<URL> {
	const message = await database
		.selectFrom('testInbox')
		.select('textBody')
		.where('toAddress', '=', to)
		.orderBy('id', 'desc')
		.executeTakeFirstOrThrow();
	const match = /https?:\/\/\S+/.exec(message.textBody);
	if (!match) throw new Error('The captured email has no link.');
	return new URL(match[0]);
}

/** The headers of a request that carries the session cookies from a `Set-Cookie` response. */
export function cookieHeaders(response: Headers): Headers {
	const cookies = response.getSetCookie().map((cookie) => cookie.split(';')[0]);
	return new Headers({ cookie: cookies.join('; ') });
}
