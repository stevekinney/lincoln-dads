import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';

describe('Hyperdrive binding', () => {
	it('exposes a PostgreSQL connection string inside the Workers runtime', () => {
		expect(typeof env.HYPERDRIVE.connectionString).toBe('string');
		expect(env.HYPERDRIVE.connectionString.length).toBeGreaterThan(0);
		expect(env.HYPERDRIVE.connectionString.startsWith('postgres')).toBe(true);
	});
});
