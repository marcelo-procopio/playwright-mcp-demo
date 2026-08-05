import { type Locator, type Page } from '@playwright/test';
import selectors from '../selectors.json';

export type SortOption = 'az' | 'za' | 'lohi' | 'hilo';

export class ProductsPage {
  readonly page: Page;
  readonly cartLink: Locator;
  readonly cartBadge: Locator;
  readonly checkoutButton: Locator;
  readonly title: Locator;
  readonly sortSelect: Locator;
  readonly openMenuButton: Locator;
  readonly logoutLink: Locator;
  readonly resetAppStateLink: Locator;
  readonly closeMenuButton: Locator;
  readonly inventoryItems: Locator;

  constructor(page: Page) {
    this.page = page;
    this.cartLink = page.locator(selectors.products.cartLink);
    this.cartBadge = page.locator(selectors.products.cartBadge);
    this.checkoutButton = page.locator(selectors.cart.checkoutButton);
    this.title = page.locator(selectors.products.title);
    this.sortSelect = page.locator(selectors.products.sortSelect);
    this.openMenuButton = page.locator(selectors.products.openMenu);
    this.logoutLink = page.locator(selectors.products.logoutLink);
    this.resetAppStateLink = page.locator(selectors.products.resetAppStateLink);
    this.closeMenuButton = page.locator(selectors.products.closeMenu);
    this.inventoryItems = page.locator(selectors.products.inventoryItem);
  }

  private productItem(productName: string): Locator {
    return this.page.locator(selectors.products.inventoryItem, { hasText: productName });
  }

  async addProductToCart(productName: string): Promise<void> {
    await this.productItem(productName).locator(selectors.products.addToCartButton).click();
  }

  async removeProductFromCart(productName: string): Promise<void> {
    await this.productItem(productName).locator(selectors.products.removeButton).click();
  }

  async getCartCount(): Promise<number> {
    if (!(await this.cartBadge.isVisible())) {
      return 0;
    }
    const text = (await this.cartBadge.textContent())?.trim() ?? '0';
    return Number(text);
  }

  async getProductNames(): Promise<string[]> {
    return this.page.locator(selectors.products.inventoryItemName).allTextContents();
  }

  async getProductPrices(): Promise<number[]> {
    const prices = await this.page.locator(selectors.products.inventoryItemPrice).allTextContents();
    return prices.map((price) => Number(price.replace('$', '').trim()));
  }

  async getProductImageSources(): Promise<string[]> {
    return this.page.locator(selectors.products.inventoryItemImg).evaluateAll((images) =>
      images.map((img) => (img as HTMLImageElement).getAttribute('src') ?? ''),
    );
  }

  async sortBy(option: SortOption): Promise<void> {
    await this.sortSelect.selectOption(option);
  }

  async goToCart(): Promise<void> {
    await this.cartLink.click();
  }

  async goToCheckout(): Promise<void> {
    await this.cartLink.click();
    await this.checkoutButton.click();
  }

  async openMenu(): Promise<void> {
    await this.openMenuButton.click();
  }

  async resetAppState(): Promise<void> {
    await this.openMenu();
    await this.resetAppStateLink.click();
    if (await this.closeMenuButton.isVisible()) {
      await this.closeMenuButton.click();
    }
  }

  async logout(): Promise<void> {
    await this.openMenu();
    await this.logoutLink.click();
  }

  async isDisplayed(): Promise<boolean> {
    return this.title.isVisible();
  }
}
