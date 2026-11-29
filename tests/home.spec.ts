import { expect, test } from '@playwright/test';

test('the home page responds 200 and renders the Lincoln Dads heading', async ({ page }) => {
	const response = await page.goto('/');
	expect(response?.status()).toBe(200);
	await expect(page.getByRole('heading', { level: 1 })).toContainText('Lincoln Dads');
});
