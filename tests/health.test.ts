import {
	Kysely,
	PostgresAdapter,
	PostgresIntrospector,
	PostgresQueryCompiler,
	type DatabaseConnection,
	type Driver
} from 'kysely';
import { describe, expect, it } from 'vitest';
import { healthResponse, type Database, type DatabaseSchema } from '../src/lib/server/database';

/** A driver whose connections fail, standing in for an unreachable database. */
class FailingDriver implements Driver {
	async init(): Promise<void> {}
	async acquireConnection(): Promise<DatabaseConnection> {
		throw new Error('connection refused');
	}
	async beginTransaction(): Promise<void> {}
	async commitTransaction(): Promise<void> {}
	async rollbackTransaction(): Promise<void> {}
	async releaseConnection(): Promise<void> {}
	async destroy(): Promise<void> {}
}

function failingDatabase(): Database {
	return new Kysely<DatabaseSchema>({
		dialect: {
			createAdapter: () => new PostgresAdapter(),
			createDriver: () => new FailingDriver(),
			createIntrospector: (database) => new PostgresIntrospector(database),
			createQueryCompiler: () => new PostgresQueryCompiler()
		}
	});
}

describe('healthResponse', () => {
	it('answers 503 with an error body when the database query fails', async () => {
		const response = await healthResponse(failingDatabase());
		expect(response.status).toBe(503);
		expect(await response.json()).toEqual({ status: 'error', database: 'error' });
	});
});
