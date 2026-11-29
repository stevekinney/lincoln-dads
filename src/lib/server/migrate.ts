import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { explicitSslMode } from '#lib/server/connection-string.ts';

const migrationsDirectory = fileURLToPath(new URL('../../../migrations/', import.meta.url));

/** Names of the SQL files in `directory`, in filename order. */
export async function listMigrationFiles(directory: string): Promise<string[]> {
	const names = await readdir(directory);
	return names.filter((name) => name.endsWith('.sql')).sort();
}

/**
 * Applies every migration not yet recorded in `schema_migrations`, in filename order, each in
 * its own transaction. Returns the names applied by this run.
 */
export async function migrate(connectionString: string, directory: string): Promise<string[]> {
	const client = new pg.Client({ connectionString: explicitSslMode(connectionString) });
	await client.connect();
	const applied: string[] = [];
	try {
		await client.query(
			`create table if not exists schema_migrations (
				name text primary key,
				applied_at timestamptz not null default now()
			)`
		);
		const { rows } = await client.query<{ name: string }>('select name from schema_migrations');
		const recorded = new Set(rows.map((row) => row.name));
		for (const name of await listMigrationFiles(directory)) {
			if (recorded.has(name)) continue;
			const statements = await readFile(`${directory}/${name}`, 'utf8');
			try {
				await client.query('begin');
				await client.query(statements);
				await client.query('insert into schema_migrations (name) values ($1)', [name]);
				await client.query('commit');
			} catch (error) {
				await client.query('rollback');
				throw error;
			}
			applied.push(name);
		}
	} finally {
		await client.end();
	}
	return applied;
}

async function main(): Promise<void> {
	const connectionString = process.env.DATABASE_URL;
	if (!connectionString) {
		console.error('DATABASE_URL is not set. Put it in .dev.vars or the environment.');
		process.exit(1);
	}
	const applied = await migrate(connectionString, migrationsDirectory);
	console.log(
		applied.length === 0
			? 'No migrations to apply.'
			: `Applied ${applied.length} migration(s): ${applied.join(', ')}`
	);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
	await main();
}
