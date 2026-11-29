/**
 * Pins the `verify-full` TLS mode in a PostgreSQL connection string.
 *
 * `pg` currently treats `sslmode=require`, `prefer` and `verify-ca` as aliases for
 * `verify-full`, warns that the next major version will switch them to the weaker libpq meanings,
 * and then keeps verifying the certificate and host name. Writing `verify-full` ourselves asks
 * for the stronger mode explicitly, so the connection behaves the same after that upgrade and
 * the warning has no cause left. A string without `sslmode`, or with any other mode, is returned
 * unchanged.
 */
export function explicitSslMode(connectionString: string): string {
	return connectionString.replace(
		/([?&])sslmode=(require|prefer|verify-ca)(?=&|$)/,
		'$1sslmode=verify-full'
	);
}
