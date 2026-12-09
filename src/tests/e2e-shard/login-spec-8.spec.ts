import { expect, test } from '@fixtures/test-base';
import { getLoginCredentials } from './login-test-data';
import { submitShardLogin } from './login-shard-support';

const user = getLoginCredentials('standard_user');

test('TC08 - incorrect password is rejected', async ({ page }) => {
    await submitShardLogin(page, user.username, 'wrong_password');
    await expect(page.locator('[data-test="error"]')).toBeVisible();
});
