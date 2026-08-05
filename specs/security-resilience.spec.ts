import { test, expect, devices } from '@playwright/test';
import { LoginPage } from '../pages/LoginPage';
import { ProductsPage } from '../pages/ProductsPage';
import { CheckoutPage } from '../pages/CheckoutPage';
import users from '../data/users.json';
import payloads from '../data/security-payloads.json';
import selectors from '../selectors.json';

type TestUser = (typeof users)[number];

const validUser = users.find((user: TestUser) => user.shouldSucceed)!;

const products = {
  backpack: 'Sauce Labs Backpack',
  bikeLight: 'Sauce Labs Bike Light',
} as const;

test.describe('Security & input sanitization', () => {
  let loginPage: LoginPage;
  let productsPage: ProductsPage;
  let checkoutPage: CheckoutPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    productsPage = new ProductsPage(page);
    checkoutPage = new CheckoutPage(page);

    page.on('dialog', async (dialog) => {
      await dialog.dismiss();
      throw new Error(`Unexpected dialog opened: ${dialog.message()}`);
    });
  });

  for (const payload of payloads.xssPayloads) {
    test(`should not execute XSS payload in checkout (${payload.id})`, async ({ page }) => {
      await loginPage.navigate();
      await loginPage.login(validUser.username, validUser.password);
      await productsPage.addProductToCart(products.backpack);
      await productsPage.goToCheckout();

      await checkoutPage.fillAndContinue(payload.value, payload.value, '12345');

      await expect(page).toHaveURL(/checkout-step-two\.html/);
      await expect(page.locator('script', { hasText: 'alert(1)' })).toHaveCount(0);

      const dangerousNodes = await page.locator('img[onerror], svg[onload]').count();
      expect(dangerousNodes).toBe(0);

      await checkoutPage.finish();
      expect(await checkoutPage.getSuccessMessage()).toBe(selectors.checkout.successMessage);
    });
  }

  for (const payload of payloads.jsonBreakers) {
    test(`should keep app stable with JSON/payload breaker (${payload.id})`, async ({ page }) => {
      await loginPage.navigate();
      await loginPage.login(validUser.username, validUser.password);
      await productsPage.addProductToCart(products.bikeLight);
      await productsPage.goToCheckout();

      await checkoutPage.fillInformation(payload.value, payload.value, '99999');
      expect(await checkoutPage.getFirstNameValue()).toBe(payload.value);
      expect(await checkoutPage.getLastNameValue()).toBe(payload.value);

      await checkoutPage.continue();
      await expect(page).toHaveURL(/checkout-step-two\.html/);
      await expect(productsPage.cartLink).toBeVisible();
    });
  }

  test('should treat script tags in login fields as plain text credentials', async ({ page }) => {
    await loginPage.navigate();
    await loginPage.login('<script>alert(1)</script>', '\"},{\"role\":\"admin');

    await expect(page).toHaveURL(/saucedemo\.com\/?$/);
    expect(await loginPage.isDisplayed()).toBe(true);
    expect(await loginPage.getErrorMessage()).toMatch(/do not match|Username and password/i);
    await expect(page.locator('script', { hasText: 'alert(1)' })).toHaveCount(0);
  });
});

test.describe('Layout & responsiveness', () => {
  test.describe('Mobile viewport', () => {
    test.use({ viewport: devices['iPhone 12'].viewport });

    test('should show essential login elements on mobile', async ({ page }) => {
      const loginPage = new LoginPage(page);
      await loginPage.navigate();

      await expect(loginPage.usernameInput).toBeVisible();
      await expect(loginPage.passwordInput).toBeVisible();
      await expect(loginPage.loginButton).toBeVisible();
      await expect(loginPage.loginButton).toBeInViewport();

      const overflowX = await page.evaluate(() => {
        return document.documentElement.scrollWidth > document.documentElement.clientWidth + 1;
      });
      expect(overflowX).toBe(false);
    });

    test('should keep products and cart usable on mobile after login', async ({ page }) => {
      const loginPage = new LoginPage(page);
      const productsPage = new ProductsPage(page);

      await loginPage.navigate();
      await loginPage.login(validUser.username, validUser.password);

      await expect(productsPage.title).toBeVisible();
      await expect(productsPage.cartLink).toBeVisible();
      await expect(productsPage.openMenuButton).toBeVisible();

      await productsPage.addProductToCart(products.backpack);
      expect(await productsPage.getCartCount()).toBe(1);
      await productsPage.cartLink.scrollIntoViewIfNeeded();
      await expect(productsPage.cartLink).toBeInViewport();
      await expect(productsPage.cartBadge).toBeVisible();
    });
  });

  test.describe('Tablet viewport', () => {
    test.use({ viewport: devices['iPad Mini'].viewport });

    test('should render inventory layout correctly on tablet', async ({ page }) => {
      const loginPage = new LoginPage(page);
      const productsPage = new ProductsPage(page);

      await loginPage.navigate();
      await loginPage.login(validUser.username, validUser.password);

      await expect(page).toHaveURL(/inventory\.html/);
      await expect(productsPage.title).toHaveText('Products');
      await expect(page.locator(selectors.products.inventoryItem).first()).toBeVisible();
      await expect(productsPage.cartLink).toBeInViewport();
    });
  });

  test('should adapt essential controls when resizing from desktop to mobile', async ({ page }) => {
    const loginPage = new LoginPage(page);
    const productsPage = new ProductsPage(page);

    await page.setViewportSize({ width: 1280, height: 720 });
    await loginPage.navigate();
    await loginPage.login(validUser.username, validUser.password);
    await expect(productsPage.title).toBeVisible();

    await page.setViewportSize({ width: 375, height: 667 });
    await expect(productsPage.title).toBeVisible();
    await expect(productsPage.cartLink).toBeVisible();
    await expect(productsPage.openMenuButton).toBeVisible();
    await expect(productsPage.openMenuButton).toBeInViewport();
  });
});

test.describe('Network & API interception (mocks)', () => {
  let loginPage: LoginPage;
  let productsPage: ProductsPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    productsPage = new ProductsPage(page);
  });

  test('should keep inventory usable when product images return HTTP 500', async ({ page }) => {
    await page.route('**/*.{png,jpg,jpeg,webp,svg,gif}', async (route) => {
      await route.fulfill({
        status: 500,
        contentType: 'text/plain',
        body: 'Internal Server Error',
      });
    });

    await loginPage.navigate();
    await loginPage.login(validUser.username, validUser.password);

    await expect(productsPage.title).toHaveText('Products');
    await expect(page.locator(selectors.products.inventoryItem).first()).toBeVisible();

    await productsPage.addProductToCart(products.backpack);
    expect(await productsPage.getCartCount()).toBe(1);
  });

  test('should remain interactive when static media requests are aborted (timeout)', async ({ page }) => {
    await page.route('**/static/media/**', async (route) => {
      await route.abort('timedout');
    });

    await loginPage.navigate();
    await loginPage.login(validUser.username, validUser.password);

    await expect(productsPage.title).toBeVisible();
    await expect(loginPage.loginButton).toHaveCount(0);
    await productsPage.addProductToCart(products.bikeLight);
    expect(await productsPage.getCartCount()).toBe(1);
  });

  test('should tolerate slow asset responses without breaking checkout entry', async ({ page }) => {
    await page.route('**/*.{png,jpg,jpeg,webp}', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 2500));
      await route.fulfill({
        status: 200,
        contentType: 'image/png',
        body: Buffer.from(
          'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
          'base64',
        ),
      });
    });

    await loginPage.navigate();
    await loginPage.login(validUser.username, validUser.password);
    await productsPage.addProductToCart(products.backpack);
    await productsPage.goToCheckout();

    await expect(page).toHaveURL(/checkout-step-one\.html/);
    await expect(page.locator(selectors.checkout.firstName)).toBeVisible();
  });

  test('should show login page even if a secondary stylesheet fails with 500', async ({ page }) => {
    let blockedStyles = 0;

    await page.route('**/*.css', async (route) => {
      blockedStyles += 1;
      await route.fulfill({
        status: 500,
        contentType: 'text/plain',
        body: 'CSS unavailable',
      });
    });

    await loginPage.navigate();

    expect(blockedStyles).toBeGreaterThan(0);
    await expect(loginPage.usernameInput).toBeVisible();
    await expect(loginPage.passwordInput).toBeVisible();
    await expect(loginPage.loginButton).toBeVisible();
  });
});
