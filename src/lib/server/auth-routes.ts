/** The path Better Auth's handler is mounted under. */
export const authBasePath = '/api/auth';

/**
 * The Better Auth endpoints a browser may call directly: the passkey ceremonies. Everything
 * else answers 404, which matters most for `GET /magic-link/verify` and `GET /verify-email`.
 * Both redeem a token on GET, so a mail scanner that fetched them would consume the link. The
 * app redeems tokens only from its own POST pages, calling the Better Auth API on the server.
 */
const browserRoutes = new Set([
	'GET /passkey/generate-register-options',
	'POST /passkey/verify-registration',
	'GET /passkey/generate-authenticate-options',
	'POST /passkey/verify-authentication'
]);

export function isBrowserAuthRoute(method: string, pathname: string): boolean {
	if (!pathname.startsWith(`${authBasePath}/`)) return false;
	return browserRoutes.has(`${method.toUpperCase()} ${pathname.slice(authBasePath.length)}`);
}

export function isAuthPath(pathname: string): boolean {
	return pathname === authBasePath || pathname.startsWith(`${authBasePath}/`);
}
