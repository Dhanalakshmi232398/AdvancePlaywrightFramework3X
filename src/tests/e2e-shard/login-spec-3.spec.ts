import { expect, test } from '@fixtures/test-base';
import { getLoginCredentials } from './login-test-data';
import { submitShardLogin } from './login-shard-support';

const user = getLoginCredentials('performance_glitch_user');

test('TC03 - valid login with performance_glitch_user', async ({ inventoryPage, page }) => {
    await submitShardLogin(page, user.username, user.password);
    await inventoryPage.assertLoaded();
    await expect(page).toHaveTitle('TTACart - Products');
});
