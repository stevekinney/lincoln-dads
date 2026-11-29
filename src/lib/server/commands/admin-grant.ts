import { fileURLToPath } from 'node:url';
import { grantAdministrator } from '#lib/server/administrator.ts';
import { createDatabase } from '#lib/server/database.ts';

/**
 * `npm run admin:grant -- <email>`: the owner's way to create the first administrator. It runs
 * with database credentials (`DATABASE_URL`) and has no web counterpart.
 */
async function main(): Promise<void> {
	const email = process.argv[2];
	const connectionString = process.env.DATABASE_URL;
	if (!email) {
		console.error('Usage: npm run admin:grant -- <email>');
		process.exit(1);
	}
	if (!connectionString) {
		console.error('DATABASE_URL is not set. Put it in .dev.vars or the environment.');
		process.exit(1);
	}
	const database = createDatabase(connectionString);
	try {
		const result = await grantAdministrator(database, email);
		const created = result.created ? ' The person did not exist and was created.' : '';
		const already = result.alreadyAdministrator ? ' They were already an administrator.' : '';
		console.log(
			`Granted the administrator role to ${email.trim().toLowerCase()} (person ${result.personId}).${created}${already} Their next administrator request starts passkey enrollment.`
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
