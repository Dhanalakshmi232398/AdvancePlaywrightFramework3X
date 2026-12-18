import { expect, test } from '@tta/tta-cart-common';

const password = process.env.TTA_PASSWORD || 'tta_secret';

test('a locked-out shopper stays on the login page', async ({ loginPage, page }) => {
    await loginPage.loginAs('locked_out_user', password);
    await loginPage.expectErrorContains('locked out');
    await expect(page).toHaveURL(/\/playwright\/ttacart\/(?:index\.html)?$/);
});
