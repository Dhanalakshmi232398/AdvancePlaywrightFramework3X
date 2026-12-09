import { expect, test } from '@fixtures/test-base';
import { getLoginCredentials } from './login-test-data';
import { submitShardLogin } from './login-shard-support';

const user = getLoginCredentials('standard_user');

test('TC01 - valid login with standard_user', async ({ inventoryPage, page }) => {
    await submitShardLogin(page, user.username, user.password);
    await inventoryPage.assertLoaded();
    await expect(page).toHaveTitle('TTACart - Products');
});
