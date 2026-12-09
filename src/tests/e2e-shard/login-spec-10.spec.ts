import { expect, test } from '@fixtures/test-base';
import { getLoginCredentials } from './login-test-data';
import { submitShardLogin } from './login-shard-support';

const user = getLoginCredentials('standard_user');

test('TC10 - username is required', async ({ page }) => {
    await submitShardLogin(page, '', user.password);
    const usernameIsValid = await page.locator('[data-test="username"]')
        .evaluate((input) => (input as HTMLInputElement).validity.valid);
    expect(usernameIsValid).toBe(false);
});
