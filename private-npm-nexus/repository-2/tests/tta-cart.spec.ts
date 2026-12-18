import { expect, test } from '@tta/tta-cart-common';

const username = process.env.TTA_USERNAME || 'standard_user';
const password = process.env.TTA_PASSWORD || 'tta_secret';
const productId = 'test-allthethings-tshirt-red';

test('Repository 2 - add a product and see it in TTACart', async ({
    loginPage,
    inventoryPage,
    cartPage,
}) => {
    await loginPage.loginAs(username, password);
    await inventoryPage.assertLoaded();
    await inventoryPage.addToCart(productId);
    expect(await inventoryPage.cartCount()).toBe(1);

    await inventoryPage.openCart();
    await cartPage.assertLoaded();
    expect(await cartPage.rowCount()).toBe(1);
    expect(await cartPage.itemNamesList()).toHaveLength(1);
});
