import { expect, Page } from '@playwright/test';

const loginUrl = 'https://app.thetestingacademy.com/playwright/ttacart/';

export async function submitShardLogin(page: Page, username: string, password: string): Promise<void> {
    await page.goto(loginUrl, { waitUntil: 'domcontentloaded', timeout: 60_000 });

    const usernameInput = page.locator('[data-test="username"]');
    const passwordInput = page.locator('[data-test="password"]');
    const loginButton = page.locator('[data-test="login-button"]');

    await expect(usernameInput).toBeVisible({ timeout: 60_000 });
    await usernameInput.fill(username, { timeout: 30_000 });
    await passwordInput.fill(password, { timeout: 30_000 });
    await loginButton.click({ timeout: 30_000 });

    if (!username || !password) {
        return;
    }

    const errorBox = page.locator('[data-test="error"]');
    await expect.poll(async () => (
        page.url().includes('/inventory') || await errorBox.isVisible()
    ), { timeout: 60_000 }).toBe(true);
}
