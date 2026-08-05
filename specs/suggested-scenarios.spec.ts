import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { LoginPage } from '../pages/LoginPage';
import { ProductsPage } from '../pages/ProductsPage';
import { CheckoutPage } from '../pages/CheckoutPage';
import users from '../data/users.json';
import selectors from '../selectors.json';

type TestUser = (typeof users)[number];

const validUser = users.find((user: TestUser) => user.id === 'valid_user')!;
const problemUser = users.find((user: TestUser) => user.id === 'problem_user')!;
const glitchUser = users.find((user: TestUser) => user.id === 'performance_glitch_user')!;

const products = {
  backpack: 'Sauce Labs Backpack',
  bikeLight: 'Sauce Labs Bike Light',
  boltTShirt: 'Sauce Labs Bolt T-Shirt',
} as const;

test.describe('Suggested scenarios', () => {
  let loginPage: LoginPage;
  let productsPage: ProductsPage;
  let checkoutPage: CheckoutPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    productsPage = new ProductsPage(page);
    checkoutPage = new CheckoutPage(page);
  });

  test.describe('Product sorting', () => {
    test.beforeEach(async () => {
      await loginPage.navigate();
      await loginPage.login(validUser.username, validUser.password);
    });

    test('should sort products by name A to Z', async () => {
      await productsPage.sortBy('az');
      const names = await productsPage.getProductNames();
      expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
    });

    test('should sort products by name Z to A', async () => {
      await productsPage.sortBy('za');
      const names = await productsPage.getProductNames();
      expect(names).toEqual([...names].sort((a, b) => b.localeCompare(a)));
    });

    test('should sort products by price low to high', async () => {
      await productsPage.sortBy('lohi');
      const prices = await productsPage.getProductPrices();
      expect(prices).toEqual([...prices].sort((a, b) => a - b));
    });

    test('should sort products by price high to low', async () => {
      await productsPage.sortBy('hilo');
      const prices = await productsPage.getProductPrices();
      expect(prices).toEqual([...prices].sort((a, b) => b - a));
    });
  });

  test.describe('Cart deep links', () => {
    test('should redirect unauthenticated /cart.html access to login', async ({ page }) => {
      await page.goto(`${selectors.url}/cart.html`);

      await expect(page).toHaveURL(/saucedemo\.com\/?$/);
      expect(await loginPage.isDisplayed()).toBe(true);
      expect(await loginPage.getErrorMessage()).toMatch(/You can only access .* when you are logged in/i);
    });

    test('should redirect unauthenticated /checkout-step-one.html access to login', async ({ page }) => {
      await page.goto(`${selectors.url}/checkout-step-one.html`);

      await expect(page).toHaveURL(/saucedemo\.com\/?$/);
      expect(await loginPage.isDisplayed()).toBe(true);
      expect(await loginPage.getErrorMessage()).toMatch(/You can only access .* when you are logged in/i);
    });
  });

  test.describe('Reset App State', () => {
    test('should clear cart after Reset App State from burger menu', async () => {
      await loginPage.navigate();
      await loginPage.login(validUser.username, validUser.password);

      await productsPage.addProductToCart(products.backpack);
      await productsPage.addProductToCart(products.bikeLight);
      expect(await productsPage.getCartCount()).toBe(2);

      await productsPage.resetAppState();

      expect(await productsPage.getCartCount()).toBe(0);
      await expect(productsPage.cartBadge).toHaveCount(0);
    });
  });

  test.describe('Problem user', () => {
    test('should login but expose broken or mismatched product images', async ({ page }) => {
      await loginPage.navigate();
      await loginPage.login(problemUser.username, problemUser.password);
      await expect(page).toHaveURL(/inventory\.html/);

      const imageSources = await productsPage.getProductImageSources();
      expect(imageSources.length).toBeGreaterThan(0);

      const uniqueSources = new Set(imageSources);
      const hasBrokenOrMismatchedImages =
        uniqueSources.size < imageSources.length ||
        imageSources.some((src) => src.includes('WithGarbage') || src.includes('sl-404') || !src);

      expect(hasBrokenOrMismatchedImages).toBe(true);
      await expect(productsPage.title).toHaveText('Products');
    });
  });

  test.describe('Performance glitch user', () => {
    test('should eventually reach inventory with extended timeout', async ({ page }) => {
      test.setTimeout(60_000);

      await loginPage.navigate();
      await loginPage.login(glitchUser.username, glitchUser.password);

      await expect(page).toHaveURL(/inventory\.html/, { timeout: 45_000 });
      await expect(productsPage.title).toHaveText('Products', { timeout: 45_000 });
      await expect.soft(productsPage.cartLink).toBeVisible();
      await expect.soft(productsPage.sortSelect).toBeVisible();
    });
  });

  test.describe('Accessibility', () => {
    test('should have no critical/serious a11y violations on login page', async ({ page }) => {
      await loginPage.navigate();

      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa'])
        .analyze();

      const criticalOrSerious = results.violations.filter((v) =>
        ['critical', 'serious'].includes(v.impact ?? ''),
      );

      expect(criticalOrSerious, JSON.stringify(criticalOrSerious, null, 2)).toEqual([]);
    });

    test('should flag known inventory a11y debt and block unexpected critical/serious issues', async ({ page }) => {
      await loginPage.navigate();
      await loginPage.login(validUser.username, validUser.password);

      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa'])
        .analyze();

      const criticalOrSerious = results.violations.filter((v) =>
        ['critical', 'serious'].includes(v.impact ?? ''),
      );
      const knownDebtIds = ['select-name'];
      const unexpected = criticalOrSerious.filter((v) => !knownDebtIds.includes(v.id));

      expect(
        criticalOrSerious.map((v) => v.id),
        'expected Sauce Demo sort select accessible-name debt',
      ).toEqual(expect.arrayContaining(knownDebtIds));
      expect(unexpected, JSON.stringify(unexpected, null, 2)).toEqual([]);
    });
  });

  test.describe('Keyboard-only', () => {
    test('should login using keyboard Tab and Enter', async ({ page }) => {
      await loginPage.navigate();
      await loginPage.usernameInput.focus();

      await page.keyboard.type(validUser.username);
      await page.keyboard.press('Tab');
      await page.keyboard.type(validUser.password);
      await page.keyboard.press('Enter');

      await expect(page).toHaveURL(/inventory\.html/);
      await expect(productsPage.title).toHaveText('Products');
    });

    test('should complete checkout info step using keyboard', async ({ page }) => {
      await loginPage.navigate();
      await loginPage.login(validUser.username, validUser.password);
      await productsPage.addProductToCart(products.backpack);
      await productsPage.goToCheckout();
      await expect(page).toHaveURL(/checkout-step-one\.html/);

      await checkoutPage.firstNameInput.focus();
      await page.keyboard.type('Keyboard');
      await page.keyboard.press('Tab');
      await page.keyboard.type('User');
      await page.keyboard.press('Tab');
      await page.keyboard.type('12345');
      // Cancel sits before Continue in tab order; focus Continue explicitly.
      await checkoutPage.continueButton.focus();
      await page.keyboard.press('Enter');

      await expect(page).toHaveURL(/checkout-step-two\.html/);
    });
  });

  test.describe('Visual regression', () => {
    test('inventory page should match visual snapshot', async ({ page }) => {
      await loginPage.navigate();
      await loginPage.login(validUser.username, validUser.password);
      await expect(productsPage.title).toHaveText('Products');

      await expect(page).toHaveScreenshot('inventory.png', {
        fullPage: true,
        animations: 'disabled',
        maxDiffPixelRatio: 0.05,
      });
    });

    test('cart page should match visual snapshot', async ({ page }) => {
      await loginPage.navigate();
      await loginPage.login(validUser.username, validUser.password);
      await productsPage.addProductToCart(products.backpack);
      await productsPage.goToCart();
      await expect(page.locator(selectors.products.title)).toHaveText('Your Cart');

      await expect(page).toHaveScreenshot('cart.png', {
        fullPage: true,
        animations: 'disabled',
        maxDiffPixelRatio: 0.05,
      });
    });
  });

  test.describe('Concurrent tabs', () => {
    test('should keep cart in sync across tabs in the same session', async ({ context, page }) => {
      await loginPage.navigate();
      await loginPage.login(validUser.username, validUser.password);
      await productsPage.addProductToCart(products.backpack);
      expect(await productsPage.getCartCount()).toBe(1);

      const secondPage = await context.newPage();
      const secondProducts = new ProductsPage(secondPage);
      await secondPage.goto(`${selectors.url}/inventory.html`);

      expect(await secondProducts.getCartCount()).toBe(1);

      await secondProducts.addProductToCart(products.bikeLight);
      expect(await secondProducts.getCartCount()).toBe(2);

      await page.reload();
      expect(await productsPage.getCartCount()).toBe(2);

      await secondPage.close();
    });

    test('should isolate session after logout from one tab', async ({ context, page }) => {
      await loginPage.navigate();
      await loginPage.login(validUser.username, validUser.password);

      const secondPage = await context.newPage();
      await secondPage.goto(`${selectors.url}/inventory.html`);
      await expect(secondPage).toHaveURL(/inventory\.html/);

      await productsPage.logout();
      await expect(page).toHaveURL(/saucedemo\.com\/?$/);

      await secondPage.reload();
      await expect(secondPage).toHaveURL(/saucedemo\.com\/?$/);
      await expect(secondPage.locator(selectors.login.loginButton.dataTest)).toBeVisible();

      await secondPage.close();
    });
  });

  test.describe('Session expiry', () => {
    test('should redirect to login after clearing storage mid-flow', async ({ page }) => {
      await loginPage.navigate();
      await loginPage.login(validUser.username, validUser.password);
      await expect(page).toHaveURL(/inventory\.html/);

      await page.evaluate(() => {
        localStorage.clear();
        sessionStorage.clear();
      });
      await page.context().clearCookies();

      await page.reload();
      await expect(page).toHaveURL(/saucedemo\.com\/?$/);
      expect(await loginPage.isDisplayed()).toBe(true);
    });
  });

  test.describe('i18n / locale', () => {
    test('should keep core UI stable when browser locale is pt-BR', async ({ browser }) => {
      const context = await browser.newContext({ locale: 'pt-BR' });
      const page = await context.newPage();
      const localLogin = new LoginPage(page);
      const localProducts = new ProductsPage(page);

      await localLogin.navigate();
      await expect(localLogin.loginButton).toBeVisible();

      await localLogin.login(validUser.username, validUser.password);
      await expect(localProducts.title).toHaveText('Products');

      const prices = await localProducts.getProductPrices();
      expect(prices.every((price) => Number.isFinite(price))).toBe(true);
      await expect(page.locator(selectors.products.inventoryItemPrice).first()).toContainText('$');

      await context.close();
    });

    test('should keep core UI stable when browser locale is en-US', async ({ browser }) => {
      const context = await browser.newContext({ locale: 'en-US' });
      const page = await context.newPage();
      const localLogin = new LoginPage(page);
      const localProducts = new ProductsPage(page);

      await localLogin.navigate();
      await localLogin.login(validUser.username, validUser.password);
      await expect(localProducts.title).toHaveText('Products');
      await expect(page.locator(selectors.products.inventoryItemPrice).first()).toContainText('$');

      await context.close();
    });
  });

  test.describe('Rate / abuse', () => {
    test('should not break when login button is clicked repeatedly', async ({ page }) => {
      await loginPage.navigate();
      await loginPage.usernameInput.fill(validUser.username);
      await loginPage.passwordInput.fill(validUser.password);

      const navigation = page.waitForURL(/inventory\.html/);
      await loginPage.loginButton.click();
      for (let i = 0; i < 3; i++) {
        await loginPage.loginButton.click({ timeout: 500 }).catch(() => undefined);
      }
      await navigation;

      await expect(page).toHaveURL(/inventory\.html/);
      await expect(productsPage.title).toHaveText('Products');
    });

    test('should tolerate rapid checkout continue clicks without crashing', async ({ page }) => {
      await loginPage.navigate();
      await loginPage.login(validUser.username, validUser.password);
      await productsPage.addProductToCart(products.backpack);
      await productsPage.goToCheckout();
      await checkoutPage.fillInformation('John', 'Doe', '12345');

      await Promise.all([
        page.waitForURL(/checkout-step-two\.html/),
        checkoutPage.continueButton.click(),
        checkoutPage.continueButton.click({ timeout: 1000 }).catch(() => undefined),
        checkoutPage.continueButton.click({ timeout: 1000 }).catch(() => undefined),
      ]);

      await expect(page).toHaveURL(/checkout-step-two\.html/);
      await expect(page.locator('body')).not.toBeEmpty();
    });
  });

  test.describe('Contract tests (mocked API)', () => {
    test('should validate mocked /api/products response schema via page.route', async ({ page }) => {
      const mockProducts = [
        { id: 1, name: 'Sauce Labs Backpack', price: 29.99, currency: 'USD' },
        { id: 2, name: 'Sauce Labs Bike Light', price: 9.99, currency: 'USD' },
      ];

      await page.route('**/api/products', async (route) => {
        expect(route.request().method()).toBe('GET');
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ items: mockProducts }),
        });
      });

      await loginPage.navigate();

      const payload = await page.evaluate(async () => {
        const response = await fetch('/api/products');
        return {
          status: response.status,
          contentType: response.headers.get('content-type'),
          body: await response.json(),
        };
      });

      expect(payload.status).toBe(200);
      expect(payload.contentType).toContain('application/json');
      expect(payload.body).toEqual({ items: mockProducts });
      expect(payload.body.items[0]).toEqual(
        expect.objectContaining({
          id: expect.any(Number),
          name: expect.any(String),
          price: expect.any(Number),
          currency: 'USD',
        }),
      );
    });

    test('should enforce image response contract for inventory product images', async ({ page }) => {
      const imageResponses: Array<{ status: number; contentType: string | null; url: string }> = [];

      page.on('response', (response) => {
        const url = response.url();
        const contentType = response.headers()['content-type'] ?? null;
        const looksLikeImage =
          /\/static\/media\//i.test(url) ||
          /\.(png|jpg|jpeg|webp|svg|gif)(\?|$)/i.test(url) ||
          Boolean(contentType?.startsWith('image/'));

        if (looksLikeImage) {
          imageResponses.push({
            status: response.status(),
            contentType,
            url,
          });
        }
      });

      await loginPage.navigate();
      await loginPage.login(validUser.username, validUser.password);
      await expect(productsPage.title).toHaveText('Products');

      const sources = await productsPage.getProductImageSources();
      expect(sources.length).toBeGreaterThan(0);
      expect(imageResponses.length).toBeGreaterThan(0);

      for (const response of imageResponses) {
        expect([200, 304]).toContain(response.status);
        if (response.contentType) {
          expect(response.contentType).toMatch(/image|octet-stream/i);
        }
      }
    });
  });
});
