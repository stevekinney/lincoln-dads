import { normalizeEmail } from '#lib/email-address.ts';
import type { Database } from '#lib/server/database.ts';

/** Administrator verification lasts this long after the last administrator request... */
export const administratorInactivityWindowMilliseconds = 30 * 60 * 1000;
/** ...and never longer than this after the passkey was verified. */
export const administratorVerificationLimitMilliseconds = 8 * 60 * 60 * 1000;

export type VerificationTimestamps = { verifiedAt: Date; lastRequestAt: Date };

/** Whether a passkey verification still counts at `now`. This is the only place the rule lives. */
export function isVerificationCurrent(timestamps: VerificationTimestamps, now: Date): boolean {
	const sinceVerified = now.getTime() - timestamps.verifiedAt.getTime();
	const sinceLastRequest = now.getTime() - timestamps.lastRequestAt.getTime();
	return (
		sinceVerified < administratorVerificationLimitMilliseconds &&
		sinceLastRequest < administratorInactivityWindowMilliseconds
	);
}

export async function isAdministrator(database: Database, personId: string): Promise<boolean> {
	const row = await database
		.selectFrom('administrators')
		.select('personId')
		.where('personId', '=', personId)
		.executeTakeFirst();
	return row !== undefined;
}

export async function countPasskeys(database: Database, personId: string): Promise<number> {
	const { count } = await database
		.selectFrom('passkeys')
		.select((builder) => builder.fn.countAll<string>().as('count'))
		.where('userId', '=', personId)
		.executeTakeFirstOrThrow();
	return Number(count);
}

/** Records that `sessionId` just verified with a passkey, replacing any earlier record. */
export async function recordAdministratorVerification(
	database: Database,
	{ sessionId, personId, now }: { sessionId: string; personId: string; now: Date }
): Promise<void> {
	await database
		.insertInto('administratorVerifications')
		.values({ sessionId, personId, verifiedAt: now, lastRequestAt: now })
		.onConflict((conflict) =>
			conflict.column('sessionId').doUpdateSet({ verifiedAt: now, lastRequestAt: now })
		)
		.execute();
}

export type AdministratorAccess =
	'not_administrator' | 'enrollment_required' | 'verification_required' | 'verified';

/**
 * Decides an administrator request. A `verified` answer also counts as administrator activity,
 * which extends the inactivity window.
 */
export async function administratorAccess(
	database: Database,
	{ sessionId, personId, now }: { sessionId: string; personId: string; now: Date }
): Promise<AdministratorAccess> {
	if (!(await isAdministrator(database, personId))) return 'not_administrator';
	if ((await countPasskeys(database, personId)) === 0) return 'enrollment_required';
	const record = await database
		.selectFrom('administratorVerifications')
		.select(['verifiedAt', 'lastRequestAt'])
		.where('sessionId', '=', sessionId)
		.where('personId', '=', personId)
		.executeTakeFirst();
	if (!record || !isVerificationCurrent(record, now)) return 'verification_required';
	await database
		.updateTable('administratorVerifications')
		.set({ lastRequestAt: now })
		.where('sessionId', '=', sessionId)
		.execute();
	return 'verified';
}

export type GrantResult = { personId: string; created: boolean; alreadyAdministrator: boolean };

/**
 * Makes the person with this email an administrator, creating the person (verified) when they
 * do not exist. The person has no passkey, so the next administrator request starts enrollment.
 */
export async function grantAdministrator(database: Database, email: string): Promise<GrantResult> {
	const normalized = normalizeEmail(email);
	if (!/^[^\s@]+@[^\s@]+$/.test(normalized)) throw new Error(`"${email}" is not an email address.`);
	return database.transaction().execute(async (transaction) => {
		const inserted = await transaction
			.insertInto('people')
			.values({ email: normalized, emailVerified: true })
			.onConflict((conflict) => conflict.column('email').doNothing())
			.returning('id')
			.executeTakeFirst();
		const person =
			inserted ??
			(await transaction
				.selectFrom('people')
				.select('id')
				.where('email', '=', normalized)
				.executeTakeFirstOrThrow());
		const role = await transaction
			.insertInto('administrators')
			.values({ personId: person.id })
			.onConflict((conflict) => conflict.column('personId').doNothing())
			.returning('personId')
			.executeTakeFirst();
		return {
			personId: person.id,
			created: inserted !== undefined,
			alreadyAdministrator: role === undefined
		};
	});
}

export type ResetResult = { personId: string; passkeysDeleted: number; sessionsEnded: number };

/** Deletes the person's passkeys and ends their sessions, after offline identity confirmation. */
export async function resetAdministratorPasskeys(
	database: Database,
	email: string
): Promise<ResetResult> {
	const normalized = normalizeEmail(email);
	return database.transaction().execute(async (transaction) => {
		const person = await transaction
			.selectFrom('people')
			.select('id')
			.where('email', '=', normalized)
			.executeTakeFirst();
		if (!person) throw new Error(`No person has the email ${normalized}.`);
		const passkeys = await transaction
			.deleteFrom('passkeys')
			.where('userId', '=', person.id)
			.executeTakeFirst();
		// Deleting a session also deletes its administrator verification.
		const sessions = await transaction
			.deleteFrom('sessions')
			.where('userId', '=', person.id)
			.executeTakeFirst();
		return {
			personId: person.id,
			passkeysDeleted: Number(passkeys.numDeletedRows),
			sessionsEnded: Number(sessions.numDeletedRows)
		};
	});
}
