import { expect, test } from '@fixtures/test-base';
import { credentials } from '@config/credentials';

const FIRST_ITEM_ID = 'test-allthethings-tshirt-red';

test('should add an item to the cart', async ({ loginPage, inventoryPage, cartPage }) => {
    await loginPage.open();
    await loginPage.loginAs(credentials.standardUser, credentials.password);
    await inventoryPage.open();
    await inventoryPage.addToCart(FIRST_ITEM_ID);
    await cartPage.open();

    expect(await cartPage.rowCount()).toBe(1);
});


/* execution command to check for eslint errors in this file:
npm exec eslint -- src/tests/e2e/e2e-checkout-eslint-error.spec.ts
npm exec eslint -- src/tests/e2e/e2e-checkout-eslint-error.spec.ts --fix 
 if ($LASTEXITCODE -eq 0) { Write-Host "ESLint passed" }*/
