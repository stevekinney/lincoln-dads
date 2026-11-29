import { env } from 'cloudflare:workers';
import { afterAll, describe, expect, it } from 'vitest';
import { createDatabase } from '#lib/server/database.ts';
import { createCaptureInboxSender } from '#lib/server/capture-inbox.ts';
import {
	administratorTestResponse,
	inboxResponse,
	inboxTokenHeader,
	isTestEnvironment
} from '#lib/server/test-routes.ts';
import { recordAdministratorVerification } from '#lib/server/administrator.ts';
import { createAdministrator, uniqueEmail } from './support/authentication.ts';

const database = createDatabase(env.HYPERDRIVE.connectionString);
const token = 'a-test-inbox-token';
const refusedEnvironments = [
	undefined,
	'',
	'production',
	'staging',
	'test',
	'Preview',
	'DEVELOPMENT',
	' preview',
	'preview ',
	'development,preview'
];

function inboxRequest(to: string, headers: Record<string, string> = {}): Request {
	return new Request(`https://example.test/__test/inbox?to=${encodeURIComponent(to)}`, { headers });
}

const recipient = uniqueEmail('inbox');

afterAll(async () => {
	await database.deleteFrom('testInbox').where('toAddress', '=', recipient).execute();
});

describe('test routes', () => {
	it('names exactly two test environments', () => {
		expect(isTestEnvironment('preview')).toBe(true);
		expect(isTestEnvironment('development')).toBe(true);
		for (const environment of refusedEnvironments)
			expect(isTestEnvironment(environment)).toBe(false);
	});

	it.each(refusedEnvironments)(
		'answers the inbox with 404 when the environment is %j',
		async (environment) => {
			// Even a correct token gets a 404 outside preview and development.
			const response = await inboxResponse({
				environment,
				token,
				request: inboxRequest(recipient, { [inboxTokenHeader]: token }),
				database
			});
			expect(response.status).toBe(404);
		}
	);

	it.each(['preview', 'development'])(
		'answers the inbox with 404 in %s without the token',
		async (environment) => {
			for (const headers of [
				{},
				{ [inboxTokenHeader]: 'wrong' },
				{ [inboxTokenHeader]: '' }
			] as Record<string, string>[]) {
				const response = await inboxResponse({
					environment,
					token,
					request: inboxRequest(recipient, headers),
					database
				});
				expect(response.status).toBe(404);
			}
		}
	);

	it('answers the inbox with 404 when no token secret is configured', async () => {
		const response = await inboxResponse({
			environment: 'preview',
			token: undefined,
			request: inboxRequest(recipient, { [inboxTokenHeader]: 'anything' }),
			database
		});
		expect(response.status).toBe(404);
	});

	it.each(['preview', 'development'])(
		'returns the captured emails in %s with the token',
		async (environment) => {
			await createCaptureInboxSender(
				database,
				environment
			)({
				to: recipient,
				subject: 'Hello',
				text: 'Body'
			});
			const response = await inboxResponse({
				environment,
				token,
				request: inboxRequest(recipient, { [inboxTokenHeader]: token }),
				database
			});
			expect(response.status).toBe(200);
			const { messages } = (await response.json()) as {
				messages: { subject: string; to: string }[];
			};
			expect(messages[0]).toMatchObject({ to: recipient, subject: 'Hello' });
		}
	);

	describe('administrator route for a granted administrator with a passkey and a current verification', () => {
		const administratorRequest = (headers: Record<string, string> = {}) =>
			new Request('https://example.test/__test/administrator', { headers });

		async function verifiedAdministrator() {
			const administrator = await createAdministrator(database, 'route-admin');
			await recordAdministratorVerification(database, {
				sessionId: administrator.sessionId,
				personId: administrator.personId,
				now: new Date()
			});
			return administrator;
		}

		it.each(['preview', 'development'])('answers 200 in %s', async (environment) => {
			const administrator = await verifiedAdministrator();
			const response = await administratorTestResponse({
				environment,
				token,
				request: administratorRequest({ [inboxTokenHeader]: token }),
				database,
				session: { sessionId: administrator.sessionId, personId: administrator.personId },
				now: new Date()
			});
			expect(response.status).toBe(200);
			expect(await response.json()).toEqual({
				administrator: true,
				personId: administrator.personId
			});
		});

		it.each(refusedEnvironments)('answers 404 when the environment is %j', async (environment) => {
			const administrator = await verifiedAdministrator();
			const response = await administratorTestResponse({
				environment,
				token,
				request: administratorRequest({ [inboxTokenHeader]: token }),
				database,
				session: { sessionId: administrator.sessionId, personId: administrator.personId },
				now: new Date()
			});
			expect(response.status).toBe(404);
		});

		it.each(['preview', 'development'])(
			'answers 404 in %s without the token header',
			async (environment) => {
				const administrator = await verifiedAdministrator();
				for (const headers of [{}, { [inboxTokenHeader]: 'wrong' }] as Record<string, string>[]) {
					const response = await administratorTestResponse({
						environment,
						token,
						request: administratorRequest(headers),
						database,
						session: { sessionId: administrator.sessionId, personId: administrator.personId },
						now: new Date()
					});
					expect(response.status).toBe(404);
				}
			}
		);
	});

	it.each(['preview', 'development'])(
		'answers the administrator route with 404 in %s without a session',
		async (environment) => {
			const response = await administratorTestResponse({
				environment,
				token,
				request: new Request('https://example.test/__test/administrator', {
					headers: { [inboxTokenHeader]: token }
				}),
				database,
				session: null,
				now: new Date()
			});
			expect(response.status).toBe(404);
		}
	);
});

describe('capture adapter', () => {
	it('refuses recipients outside lincolndads.test', async () => {
		const send = createCaptureInboxSender(database, 'preview');
		await expect(send({ to: 'someone@example.com', subject: 's', text: 't' })).rejects.toThrow(
			/lincolndads\.test/
		);
	});

	it.each(refusedEnvironments)(
		'refuses to capture when the environment is %j',
		async (environment) => {
			const send = createCaptureInboxSender(database, environment);
			await expect(send({ to: recipient, subject: 's', text: 't' })).rejects.toThrow(
				/No email provider/
			);
		}
	);
});
