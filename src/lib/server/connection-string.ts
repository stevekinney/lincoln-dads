/**
 * `pg` treats `sslmode=require` as `verify-full` and warns that the meaning changes in the next
 * major version. Spell out the behavior it applies today, so the warning has nothing to say.
 */
export function explicitSslMode(connectionString: string): string {
	return connectionString.replace(
		/([?&])sslmode=(require|prefer|verify-ca)(?=&|$)/,
		'$1sslmode=verify-full'
	);
}
