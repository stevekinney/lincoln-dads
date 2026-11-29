import type { Database } from '#lib/server/database.ts';
import { isTestEnvironment } from '#lib/server/test-routes.ts';

export type EmailMessage = { to: string; subject: string; text: string };
export type SendEmail = (message: EmailMessage) => Promise<void>;

/** The only recipients the capture adapter accepts. */
export const testRecipientDomain = 'lincolndads.test';

/**
 * The capture adapter: writes each message to `test_inbox` instead of sending it. It exists in
 * preview and development, accepts only `@lincolndads.test` recipients, and fails everywhere
 * else until the selected email provider replaces it.
 */
export function createCaptureEmailSender(
	database: Database,
	environment: string | undefined
): SendEmail {
	return async ({ to, subject, text }) => {
		if (!isTestEnvironment(environment)) {
			throw new Error('No email provider is configured for this environment.');
		}
		const recipient = to.trim().toLowerCase();
		if (!recipient.endsWith(`@${testRecipientDomain}`)) {
			throw new Error(`The capture adapter only accepts @${testRecipientDomain} recipients.`);
		}
		await database
			.insertInto('testInbox')
			.values({ toAddress: recipient, subject, textBody: text, createdAt: undefined })
			.execute();
	};
}
