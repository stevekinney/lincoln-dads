import { describe, expect, it } from 'vitest';
import { explicitSslMode } from '../src/lib/server/connection-string';

describe('explicitSslMode', () => {
	it('rewrites sslmode=require to verify-full', () => {
		expect(explicitSslMode('postgres://user:pass@host/db?sslmode=require')).toBe(
			'postgres://user:pass@host/db?sslmode=verify-full'
		);
	});

	it('rewrites require when other parameters surround it', () => {
		expect(explicitSslMode('postgres://u:p@h/db?channel_binding=require&sslmode=require&x=1')).toBe(
			'postgres://u:p@h/db?channel_binding=require&sslmode=verify-full&x=1'
		);
	});

	it('leaves an existing verify-full alone', () => {
		const url = 'postgres://user:pass@host/db?sslmode=verify-full';
		expect(explicitSslMode(url)).toBe(url);
	});

	it('leaves a URL without sslmode alone', () => {
		const url = 'postgres://user:pass@host/db';
		expect(explicitSslMode(url)).toBe(url);
	});
});
