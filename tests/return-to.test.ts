import { describe, expect, it } from 'vitest';
import { sanitizeReturnTo } from '#lib/return-to.ts';

describe('sanitizeReturnTo', () => {
	it.each([
		'/',
		'/chapters/drinking-lincoln-dads',
		'/chapters/denver?tab=meetups&page=2',
		'/meetups/42#rsvp',
		'/search?q=//double'
	])('keeps the same-origin relative path %s', (path) => {
		expect(sanitizeReturnTo(path)).toBe(path);
	});

	it.each([
		'https://example.com',
		'https://example.com/chapters',
		'http://example.com',
		'//example.com',
		'//example.com/chapters',
		'///example.com',
		'/\\example.com',
		'/\t/example.com',
		'/\n/example.com',
		'\\\\example.com',
		'javascript:alert(1)',
		'data:text/html,hi',
		'chapters/denver',
		'example.com',
		''
	])('replaces %j with /', (value) => {
		expect(sanitizeReturnTo(value)).toBe('/');
	});

	it('replaces a missing value with /', () => {
		expect(sanitizeReturnTo(null)).toBe('/');
		expect(sanitizeReturnTo(undefined)).toBe('/');
	});
});
