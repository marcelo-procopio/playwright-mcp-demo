import { type Locator, type Page } from '@playwright/test';
import selectors from '../selectors.json';

export class LoginPage {
  readonly page: Page;
  readonly usernameInput: Locator;
  readonly passwordInput: Locator;
  readonly loginButton: Locator;
  readonly errorMessage: Locator;

  constructor(page: Page) {
    this.page = page;
    this.usernameInput = page.locator(selectors.login.username.dataTest);
    this.passwordInput = page.locator(selectors.login.password.dataTest);
    this.loginButton = page.locator(selectors.login.loginButton.dataTest);
    this.errorMessage = page.locator(selectors.login.errorMessage.dataTest);
  }

  async navigate(): Promise<void> {
    await this.page.goto(selectors.url);
  }

  async login(user: string, pass: string): Promise<void> {
    await this.usernameInput.fill(user);
    await this.passwordInput.fill(pass);
    await this.loginButton.click();
  }

  async getErrorMessage(): Promise<string> {
    return (await this.errorMessage.textContent())?.trim() ?? '';
  }

  async isDisplayed(): Promise<boolean> {
    return this.loginButton.isVisible();
  }
}
