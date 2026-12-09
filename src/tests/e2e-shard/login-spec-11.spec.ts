import { expect, test } from '@fixtures/test-base';
import { getLoginCredentials } from './login-test-data';
import { submitShardLogin } from './login-shard-support';

const user = getLoginCredentials('standard_user');

test('TC11 - password is required', async ({ page }) => {
    await submitShardLogin(page, user.username, '');
    const passwordIsValid = await page.locator('[data-test="password"]')
        .evaluate((input) => (input as HTMLInputElement).validity.valid);
    expect(passwordIsValid).toBe(false);
});
