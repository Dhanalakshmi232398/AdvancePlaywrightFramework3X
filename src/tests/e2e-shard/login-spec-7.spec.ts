import { expect, test } from '@fixtures/test-base';
import { getLoginCredentials } from './login-test-data';
import { submitShardLogin } from './login-shard-support';

const user = getLoginCredentials('standard_user');

test('TC07 - unknown username is rejected', async ({ page }) => {
    await submitShardLogin(page, 'unknown_user', user.password);
    await expect(page.locator('[data-test="error"]')).toBeVisible();
});
