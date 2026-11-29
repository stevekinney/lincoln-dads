import type { Database } from '#lib/server/database.ts';
import { administratorAccess } from '#lib/server/administrator.ts';

/** The environments where the capture inbox and the administrator test route exist. */
export function isTestEnvironment(environment: string | undefined): boolean {
	return environment === 'preview' || environment === 'development';
}

const notFound = () =>
	new Response(null, { status: 404, headers: { 'cache-control': 'no-store' } });

async function digest(value: string): Promise<Uint8Array> {
	return new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)));
}

/** Compares two secrets without leaking where they differ. */
async function sameSecret(supplied: string, expected: string): Promise<boolean> {
	const [left, right] = await Promise.all([digest(supplied), digest(expected)]);
	let difference = 0;
	for (let index = 0; index < left.length; index += 1) difference |= left[index]! ^ right[index]!;
	return difference === 0;
}

export const inboxTokenHeader = 'x-test-inbox-token';

type GuardedRequest = {
	environment: string | undefined;
	/** The `TEST_INBOX_TOKEN` secret. */
	token: string | undefined;
	request: Request;
};

/**
 * The guard every `/__test` route shares: preview or development, and the secret in the
 * `x-test-inbox-token` header.
 */
export async function isTestRequestAllowed({
	environment,
	token,
	request
}: GuardedRequest): Promise<boolean> {
	if (!isTestEnvironment(environment)) return false;
	const supplied = request.headers.get(inboxTokenHeader);
	return Boolean(token && supplied && (await sameSecret(supplied, token)));
}

export type InboxRequest = {
	environment: string | undefined;
	/** The `TEST_INBOX_TOKEN` secret. */
	token: string | undefined;
	request: Request;
	database: Database;
};

/**
 * `GET /__test/inbox?to=`: the captured emails for one recipient, newest first. It answers 404
 * outside preview and development, and without the secret in the `x-test-inbox-token` header.
 */
export async function inboxResponse({
	environment,
	token,
	request,
	database
}: InboxRequest): Promise<Response> {
	if (!(await isTestRequestAllowed({ environment, token, request }))) return notFound();
	const to = new URL(request.url).searchParams.get('to');
	if (!to) return Response.json({ error: 'to is required' }, { status: 400 });
	const rows = await database
		.selectFrom('testInbox')
		.select(['id', 'toAddress', 'subject', 'textBody', 'createdAt'])
		.where('toAddress', '=', to.trim().toLowerCase())
		.orderBy('id', 'desc')
		.limit(50)
		.execute();
	return Response.json(
		{
			messages: rows.map((row) => ({
				id: row.id,
				to: row.toAddress,
				subject: row.subject,
				text: row.textBody,
				createdAt: row.createdAt.toISOString()
			}))
		},
		{ headers: { 'cache-control': 'no-store' } }
	);
}

export type AdministratorTestRequest = {
	environment: string | undefined;
	/** The `TEST_INBOX_TOKEN` secret. */
	token: string | undefined;
	request: Request;
	database: Database;
	/** The signed-in person and session, when there is one. */
	session: { sessionId: string; personId: string } | null;
	now: Date;
};

/**
 * `GET /__test/administrator`: a stand-in for an administrator page. 404 outside preview and
 * development, without the `TEST_INBOX_TOKEN` header, and for anyone who is not signed in as an administrator; a redirect to passkey
 * enrollment when the administrator has no passkey; 403 without a current passkey verification.
 */
export async function administratorTestResponse({
	environment,
	token,
	request,
	database,
	session,
	now
}: AdministratorTestRequest): Promise<Response> {
	if (!(await isTestRequestAllowed({ environment, token, request })) || !session) {
		return notFound();
	}
	const access = await administratorAccess(database, { ...session, now });
	switch (access) {
		case 'not_administrator':
			return notFound();
		case 'enrollment_required':
			return new Response(null, {
				status: 303,
				headers: { location: '/admin/passkey', 'cache-control': 'no-store' }
			});
		case 'verification_required':
			return Response.json(
				{ error: 'passkey_verification_required' },
				{ status: 403, headers: { 'cache-control': 'no-store' } }
			);
		case 'verified':
			return Response.json(
				{ administrator: true, personId: session.personId },
				{ headers: { 'cache-control': 'no-store' } }
			);
	}
}
