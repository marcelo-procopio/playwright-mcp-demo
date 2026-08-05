import { type Locator, type Page } from '@playwright/test';
import selectors from '../selectors.json';

export class CheckoutPage {
  readonly page: Page;
  readonly firstNameInput: Locator;
  readonly lastNameInput: Locator;
  readonly postalCodeInput: Locator;
  readonly continueButton: Locator;
  readonly finishButton: Locator;
  readonly completeHeader: Locator;
  readonly errorMessage: Locator;

  constructor(page: Page) {
    this.page = page;
    this.firstNameInput = page.locator(selectors.checkout.firstName);
    this.lastNameInput = page.locator(selectors.checkout.lastName);
    this.postalCodeInput = page.locator(selectors.checkout.postalCode);
    this.continueButton = page.locator(selectors.checkout.continueButton);
    this.finishButton = page.locator(selectors.checkout.finishButton);
    this.completeHeader = page.locator(selectors.checkout.completeHeader);
    this.errorMessage = page.locator(selectors.checkout.errorMessage);
  }

  async fillInformation(firstName: string, lastName: string, postalCode: string): Promise<void> {
    await this.firstNameInput.fill(firstName);
    await this.lastNameInput.fill(lastName);
    await this.postalCodeInput.fill(postalCode);
  }

  async continue(): Promise<void> {
    await this.continueButton.click();
  }

  async fillAndContinue(firstName: string, lastName: string, postalCode: string): Promise<void> {
    await this.fillInformation(firstName, lastName, postalCode);
    await this.continue();
  }

  async finish(): Promise<void> {
    await this.finishButton.click();
  }

  async getSuccessMessage(): Promise<string> {
    return (await this.completeHeader.textContent())?.trim() ?? '';
  }

  async getErrorMessage(): Promise<string> {
    return (await this.errorMessage.textContent())?.trim() ?? '';
  }

  async getFirstNameValue(): Promise<string> {
    return this.firstNameInput.inputValue();
  }

  async getLastNameValue(): Promise<string> {
    return this.lastNameInput.inputValue();
  }
}
