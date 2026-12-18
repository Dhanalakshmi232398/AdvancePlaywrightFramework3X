# @tta/tta-cart-common

Shared Playwright page objects and fixtures for the TTACart demo application.
The package declares `@playwright/test` as a peer dependency, so each consumer
controls the Playwright version used to execute its specs.

```ts
import { expect, test } from '@tta/tta-cart-common';

test('add a product to the cart', async ({ loginPage, inventoryPage, cartPage }) => {
    await loginPage.loginAs('standard_user', 'tta_secret');
    await inventoryPage.assertLoaded();
    await inventoryPage.addToCart('test-allthethings-tshirt-red');
    expect(await inventoryPage.cartCount()).toBe(1);
    await inventoryPage.openCart();
    await cartPage.assertLoaded();
    expect(await cartPage.rowCount()).toBe(1);
});
```

Build before packing or publishing:

```bash
npm install
npm run build
npm pack --dry-run
```
