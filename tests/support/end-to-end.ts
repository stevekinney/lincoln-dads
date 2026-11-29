import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { createDatabase, type Database } from '#lib/server/database.ts';

const run = promisify(execFile);
const repositoryRoot = fileURLToPath(new URL('../../', import.meta.url));

/** The database the Worker under test uses: `DATABASE_URL` is its connection string. */
export function openDatabase(): Database {
	const connectionString = process.env.DATABASE_URL;
	if (!connectionString) {
		throw new Error('DATABASE_URL must name the database behind the Worker under test.');
	}
	return createDatabase(connectionString);
}

export function uniqueEmail(label: string): string {
	return `${label}-${crypto.randomUUID().slice(0, 8)}@lincolndads.test`;
}

/** Reads the capture inbox through the guarded route. */
export async function inboxFor(
	request: APIRequestContext,
	to: string
): Promise<{ id: string; subject: string; text: string }[]> {
	const token = process.env.TEST_INBOX_TOKEN;
	if (!token) throw new Error('TEST_INBOX_TOKEN must hold the Worker under test secret.');
	const response = await request.get(`/__test/inbox?to=${encodeURIComponent(to)}`, {
		headers: { 'x-test-inbox-token': token }
	});
	expect(response.status()).toBe(200);
	return ((await response.json()) as { messages: { id: string; subject: string; text: string }[] })
		.messages;
}

/** The link in the newest email for `to`. */
export async function linkFor(request: APIRequestContext, to: string): Promise<string> {
	const [latest] = await inboxFor(request, to);
	const link = latest && /https?:\/\/\S+/.exec(latest.text)?.[0];
	if (!link) throw new Error(`No email with a link was captured for ${to}.`);
	return link;
}

/** Fills the sign-in form. The link arrives in the capture inbox. */
export async function requestSignInLink(page: Page, email: string, returnTo?: string) {
	const query = returnTo ? `?returnTo=${encodeURIComponent(returnTo)}` : '';
	await page.goto(`/sign-in${query}`);
	await page.getByLabel('Email').fill(email);
	await page.getByRole('button', { name: 'Email me a link' }).click();
	await expect(page.getByText('Check your email')).toBeVisible();
}

/** Opens a sign-in link and presses the button on the page it shows. */
export async function finishSignInInBrowser(page: Page, link: string) {
	await page.goto(link);
	await expect(page.getByRole('heading', { name: 'Finish signing in' })).toBeVisible();
	await page.getByRole('button', { name: 'Finish signing in' }).click();
}

export async function signInInBrowser(page: Page, email: string, returnTo = '/account/email') {
	await requestSignInLink(page, email, returnTo);
	await finishSignInInBrowser(page, await linkFor(page.request, email));
	await page.waitForURL((url) => url.pathname + url.search === returnTo);
}

export function isHttps(baseUrl: string | undefined): boolean {
	return baseUrl?.startsWith('https://') ?? false;
}

/** The identifier Better Auth stores for a sign-in token: `magic-link:` and its SHA-256. */
export function signInTokenIdentifier(token: string): string {
	return `magic-link:${createHash('sha256').update(token).digest('base64url')}`;
}

/** Runs an owner command (`npm run <script> -- <argument>`) against `DATABASE_URL`. */
export async function runOwnerCommand(script: string, argument: string): Promise<string> {
	const { stdout, stderr } = await run('npm', ['run', script, '--', argument], {
		cwd: repositoryRoot,
		env: process.env
	});
	return `${stdout}${stderr}`.trim();
}

/** Lets a test attach a CDP virtual authenticator that approves every ceremony. */
export async function addVirtualAuthenticator(page: Page) {
	const client = await page.context().newCDPSession(page);
	await client.send('WebAuthn.enable');
	await client.send('WebAuthn.addVirtualAuthenticator', {
		options: {
			protocol: 'ctap2',
			transport: 'internal',
			hasResidentKey: true,
			hasUserVerification: true,
			isUserVerified: true,
			automaticPresenceSimulation: true
		}
	});
}
