import { expect, test } from '@fixtures/test-base';
import loginTestData from '@testdata/logintestdata.json';
import { visualStep } from '@utils/visualSteps';

const errorUser = loginTestData.find(({ username }) => username === 'error_user');

if (!errorUser) {
    throw new Error('error_user is missing from login test data');
}

test('allows error_user to log in and view the TTACart inventory', async ({ loginPage, inventoryPage, page }) => {
    await visualStep(page, 'Login page: open the login form', async () => {
        await loginPage.open();
        await loginPage.assertPasswordIsMasked();
    }, [loginPage.passwordHint]);

    await visualStep(page, 'Login page: enter error_user credentials', async () => {
        await loginPage.fillCredentials(errorUser.username, errorUser.password);
        await loginPage.assertPasswordIsMasked();
    }, [loginPage.passwordHint]);

    await visualStep(page, 'Inventory page: submit login and verify products', async () => {
        await loginPage.submitLogin();
        await inventoryPage.assertLoaded();
        await expect(page).toHaveTitle('TTACart - Products');
    });
});
