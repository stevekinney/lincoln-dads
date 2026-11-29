import {
	CamelCasePlugin,
	Kysely,
	PostgresDialect,
	sql,
	type ColumnType,
	type Generated
} from 'kysely';
import pg from 'pg';
import { explicitSslMode } from '#lib/server/connection-string.ts';

/**
 * The tables, with camelCase property names. The Kysely client maps them to the snake_case
 * columns in `migrations/`, which is also the naming Better Auth's queries arrive in.
 * Later issues add their tables here.
 */
export type DatabaseSchema = {
	people: {
		id: Generated<string>;
		email: string;
		emailVerified: Generated<boolean>;
		emailVerifiedAt: Date | null;
		displayName: string | null;
		image: string | null;
		createdAt: Generated<Date>;
		updatedAt: Generated<Date>;
	};
	administrators: {
		personId: string;
		grantedAt: Generated<Date>;
	};
	sessions: {
		id: Generated<string>;
		userId: string;
		token: string;
		expiresAt: Date;
		ipAddress: string | null;
		userAgent: string | null;
		createdAt: Generated<Date>;
		updatedAt: Generated<Date>;
	};
	passkeys: {
		id: Generated<string>;
		name: string | null;
		publicKey: string;
		userId: string;
		credentialId: string;
		counter: number;
		deviceType: string;
		backedUp: boolean;
		transports: string | null;
		createdAt: Generated<Date | null>;
		aaguid: string | null;
	};
	verifications: {
		id: Generated<string>;
		identifier: string;
		value: string;
		expiresAt: Date;
		createdAt: Generated<Date>;
		updatedAt: Generated<Date>;
	};
	administratorVerifications: {
		sessionId: string;
		personId: string;
		verifiedAt: Date;
		lastRequestAt: Date;
	};
	consumedEmailChangeTokens: {
		tokenHash: string;
		consumedAt: Generated<Date>;
	};
	testInbox: {
		id: Generated<string>;
		toAddress: string;
		subject: string;
		textBody: string;
		createdAt: ColumnType<Date, Date | undefined, never>;
	};
};

export type Database = Kysely<DatabaseSchema>;

/** Opens a Kysely client over `pg`. In a Worker, pass the Hyperdrive connection string. */
export function createDatabase(connectionString: string): Database {
	return new Kysely<DatabaseSchema>({
		dialect: new PostgresDialect({
			pool: new pg.Pool({ connectionString: explicitSslMode(connectionString), max: 1 })
		}),
		plugins: [new CamelCasePlugin()]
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
