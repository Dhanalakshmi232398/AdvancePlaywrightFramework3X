import { expect, test } from '@fixtures/test-base';
import { getLoginCredentials } from './login-test-data';
import { submitShardLogin } from './login-shard-support';

const user = getLoginCredentials('locked_out_user');

test('TC06 - locked_out_user cannot log in', async ({ page }) => {
    await submitShardLogin(page, user.username, user.password);
    await expect(page.locator('[data-test="error"]')).toBeVisible();
});
