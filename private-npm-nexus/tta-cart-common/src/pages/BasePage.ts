import type { Page } from '@playwright/test';
import { UtilElementLocator } from '../utils/UtilElementLocator';
import { createLogger, type Logger } from '../utils/logger';

export abstract class BasePage {
    protected readonly el: UtilElementLocator;
    protected readonly log: Logger;

    protected constructor(protected readonly page: Page, scope: string) {
        this.el = new UtilElementLocator(page, scope);
        this.log = createLogger(scope);
    }

    protected async goto(relativePath: string): Promise<void> {
        await this.page.goto(relativePath);
        await this.page.waitForLoadState('domcontentloaded');
    }
}
