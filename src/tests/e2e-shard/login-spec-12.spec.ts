import { expect, test } from '@fixtures/test-base';
import { getLoginCredentials } from './login-test-data';

import { submitShardLogin } from './login-shard-support';

test('TC12 - username and password are required', async ({ page }) => {
    await submitShardLogin(page, '', '');
    const usernameIsValid = await page.locator('[data-test="username"]')
        .evaluate((input) => (input as HTMLInputElement).validity.valid);
    const passwordIsValid = await page.locator('[data-test="password"]')
        .evaluate((input) => (input as HTMLInputElement).validity.valid);
    expect(usernameIsValid).toBe(false);
    expect(passwordIsValid).toBe(false);
});
