import { fileURLToPath } from 'node:url';
import { resetAdministratorPasskeys } from '#lib/server/administrator.ts';
import { createDatabase } from '#lib/server/database.ts';

/**
 * `npm run admin:reset-passkeys -- <email>`: recovery for an administrator who lost their
 * passkey. Confirm their identity offline first. It deletes their passkeys and ends their
 * sessions, so their next administrator request starts passkey enrollment again.
 */
async function main(): Promise<void> {
	const email = process.argv[2];
	const connectionString = process.env.DATABASE_URL;
	if (!email) {
		console.error('Usage: npm run admin:reset-passkeys -- <email>');
		process.exit(1);
	}
	if (!connectionString) {
		console.error('DATABASE_URL is not set. Put it in .dev.vars or the environment.');
		process.exit(1);
	}
	const database = createDatabase(connectionString);
	try {
		const result = await resetAdministratorPasskeys(database, email);
		console.log(
			`Deleted ${result.passkeysDeleted} passkey(s) and ended ${result.sessionsEnded} session(s) for ${email.trim().toLowerCase()} (person ${result.personId}).`
		);
	} catch (error) {
		console.error(error instanceof Error ? error.message : String(error));
		process.exitCode = 1;
	} finally {
		await database.destroy();
	}
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
	await main();
}
