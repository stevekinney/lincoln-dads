/**
 * Reduces a `returnTo` value to a same-origin relative path. Anything else, including an
 * absolute URL, a protocol-relative URL, a backslash path or a value with control characters,
 * becomes `/`, so a sign-in link can never send a person to another site.
 */
export function sanitizeReturnTo(value: string | null | undefined): string {
	if (typeof value !== 'string') return '/';
	// URL parsers strip tabs and newlines and treat backslashes as slashes, so `/\t/example.com`
	// and `/\example.com` would become protocol-relative. Refuse them outright.
	for (const character of value) {
		const code = character.charCodeAt(0);
		if (code <= 0x1f || code === 0x7f || character === '\\') return '/';
	}
	if (!value.startsWith('/') || value.startsWith('//')) return '/';
	const placeholder = 'https://return-to.invalid';
	try {
		if (new URL(value, placeholder).origin !== placeholder) return '/';
	} catch {
		return '/';
	}
	return value;
}
