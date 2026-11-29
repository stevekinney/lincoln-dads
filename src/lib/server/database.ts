import { Kysely, PostgresDialect, sql } from 'kysely';
import pg from 'pg';

// The tables are added by later issues. Until then the schema is empty.
export type DatabaseSchema = Record<string, never>;

export type Database = Kysely<DatabaseSchema>;

/** Opens a Kysely client over `pg`. In a Worker, pass the Hyperdrive connection string. */
export function createDatabase(connectionString: string): Database {
	return new Kysely<DatabaseSchema>({
		dialect: new PostgresDialect({
			pool: new pg.Pool({ connectionString, max: 1 })
		})
	});
}

export type HealthReport = { status: 'ok' | 'error'; database: 'ok' | 'error' };

/** Runs `select 1` and reports the outcome as an HTTP response. Any failure becomes a 503. */
export async function healthResponse(database: Database): Promise<Response> {
	let report: HealthReport;
	try {
		await sql`select 1`.execute(database);
		report = { status: 'ok', database: 'ok' };
	} catch (error) {
		console.error('Health check failed', error instanceof Error ? error.message : String(error));
		report = { status: 'error', database: 'error' };
	}
	return Response.json(report, {
		status: report.status === 'ok' ? 200 : 503,
		headers: { 'cache-control': 'no-store' }
	});
}
