/**
 * Demonstrates locator self-healing: a deliberately stale checkout selector
 * fails, and the automatic fixture records verified locator suggestions.
 */

import { expect, test } from '@fixtures/test-base';
import { visualStep } from '@utils/visualSteps';

const FIRST_ITEM_ID = 'test-allthethings-tshirt-red';
const STALE_CHECKOUT_BUTTON = '[data-test="checkout-button"]';

test.describe('@AI E2E @Checkout Checkout with a broken locator (self-heal demo)', () => {
    test('should report suggestions for a stale checkout locator', async ({
        page,
        validLogin,
        inventoryPage,
        cartPage,
        checkoutStepOnePage,
    }) => {
        test.fail(true, 'The stale checkout locator is expected to fail for the self-heal demo.');
        void validLogin;

        await visualStep(page, 'Inventory: add first item to cart', async () => {
            await inventoryPage.assertLoaded();
            await inventoryPage.addToCart(FIRST_ITEM_ID);
        });

        await visualStep(page, 'Cart: verify one item', async () => {
            await cartPage.open();
            expect(await cartPage.rowCount()).toBe(1);
        });

        await visualStep(page, 'Cart: click checkout with stale locator', async () => {
            await page.locator(STALE_CHECKOUT_BUTTON).click({ timeout: 5_000 });
            await checkoutStepOnePage.assertLoaded();
        });
    });
});
