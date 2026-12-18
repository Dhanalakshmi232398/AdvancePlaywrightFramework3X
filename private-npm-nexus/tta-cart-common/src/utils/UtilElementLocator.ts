import { expect, type Locator, type Page } from '@playwright/test';

export type Flex = string | Locator;

export class UtilElementLocator {
    constructor(
        private readonly page: Page,
        private readonly scope = 'UtilElementLocator',
    ) {}

    private toLocator(target: Flex): Locator {
        return typeof target === 'string' ? this.page.locator(target) : target;
    }

    private describe(target: Flex): string {
        return typeof target === 'string' ? target : target.toString();
    }

    async click(target: Flex, timeout = 15_000): Promise<void> {
        console.debug(`[${this.scope}] click ${this.describe(target)}`);
        await this.toLocator(target).click({ timeout });
    }

    async fill(target: Flex, value: string, timeout = 15_000): Promise<void> {
        console.debug(`[${this.scope}] fill ${this.describe(target)}`);
        await this.toLocator(target).fill(value, { timeout });
    }

    async getAllTexts(target: Flex): Promise<string[]> {
        const values = await this.toLocator(target).allTextContents();
        return values.map((value) => value.trim());
    }

    async waitForHidden(target: Flex, timeout = 15_000): Promise<void> {
        await expect(this.toLocator(target)).toBeHidden({ timeout });
    }
}
