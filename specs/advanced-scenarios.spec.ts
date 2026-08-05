import { test, expect } from '@playwright/test';
import { LoginPage } from '../pages/LoginPage';
import { ProductsPage } from '../pages/ProductsPage';
import { CheckoutPage } from '../pages/CheckoutPage';
import users from '../data/users.json';
import selectors from '../selectors.json';

type TestUser = (typeof users)[number];

const validUser = users.find((user: TestUser) => user.shouldSucceed)!;
const lockedUser = users.find((user: TestUser) => user.id === 'locked_out_user')!;

const products = {
  backpack: 'Sauce Labs Backpack',
  bikeLight: 'Sauce Labs Bike Light',
  boltTShirt: 'Sauce Labs Bolt T-Shirt',
} as const;

test.describe('Advanced scenarios', () => {
  let loginPage: LoginPage;
  let productsPage: ProductsPage;
  let checkoutPage: CheckoutPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    productsPage = new ProductsPage(page);
    checkoutPage = new CheckoutPage(page);
  });

  test.describe('Happy path / Positive', () => {
    test('should complete full order with valid credentials', async ({ page }) => {
      await loginPage.navigate();
      await loginPage.login(validUser.username, validUser.password);

      await expect(page).toHaveURL(/inventory\.html/);
      await expect(productsPage.title).toHaveText('Products');

      await productsPage.addProductToCart(products.backpack);
      await productsPage.addProductToCart(products.bikeLight);
      expect(await productsPage.getCartCount()).toBe(2);

      await productsPage.goToCheckout();
      await checkoutPage.fillAndContinue('Jane', 'Doe', '90210');
      await expect(page).toHaveURL(/checkout-step-two\.html/);

      await checkoutPage.finish();
      await expect(page).toHaveURL(/checkout-complete\.html/);
      expect(await checkoutPage.getSuccessMessage()).toBe(selectors.checkout.successMessage);
    });

    test('should add and remove multiple items from the cart on ProductsPage', async () => {
      await loginPage.navigate();
      await loginPage.login(validUser.username, validUser.password);

      await productsPage.addProductToCart(products.backpack);
      await productsPage.addProductToCart(products.bikeLight);
      await productsPage.addProductToCart(products.boltTShirt);
      expect(await productsPage.getCartCount()).toBe(3);

      await productsPage.removeProductFromCart(products.bikeLight);
      expect(await productsPage.getCartCount()).toBe(2);

      await productsPage.removeProductFromCart(products.backpack);
      expect(await productsPage.getCartCount()).toBe(1);

      await productsPage.removeProductFromCart(products.boltTShirt);
      expect(await productsPage.getCartCount()).toBe(0);
    });
  });

  test.describe('Negative cases & validations', () => {
    test('should show exact error when locked_out_user tries to login', async ({ page }) => {
      await loginPage.navigate();
      await loginPage.login(lockedUser.username, lockedUser.password);

      await expect(page).toHaveURL(selectors.url + '/');
      expect(await loginPage.getErrorMessage()).toBe(lockedUser.expectedError);
      expect(await loginPage.isDisplayed()).toBe(true);
    });

    test('should validate blank checkout fields with required alerts', async ({ page }) => {
      await loginPage.navigate();
      await loginPage.login(validUser.username, validUser.password);
      await productsPage.addProductToCart(products.backpack);
      await productsPage.goToCheckout();

      await checkoutPage.continue();
      expect(await checkoutPage.getErrorMessage()).toBe(selectors.checkout.errors.firstNameRequired);

      await checkoutPage.fillInformation('John', '', '');
      await checkoutPage.continue();
      expect(await checkoutPage.getErrorMessage()).toBe(selectors.checkout.errors.lastNameRequired);

      await checkoutPage.fillInformation('John', 'Doe', '');
      await checkoutPage.continue();
      expect(await checkoutPage.getErrorMessage()).toBe(selectors.checkout.errors.postalCodeRequired);

      await expect(page).toHaveURL(/checkout-step-one\.html/);
    });
  });

  test.describe('Boundary value & equivalence classes', () => {
    test.beforeEach(async () => {
      await loginPage.navigate();
      await loginPage.login(validUser.username, validUser.password);
      await productsPage.addProductToCart(products.backpack);
      await productsPage.goToCheckout();
    });

    const specialNameCases = [
      { id: 'special_chars', firstName: 'J@ne!', lastName: "O'Brien-Smith", postalCode: '12345' },
      { id: 'accents', firstName: 'José', lastName: 'García', postalCode: '01310' },
      { id: 'numbers_in_name', firstName: 'User123', lastName: 'Test456', postalCode: '00000' },
    ] as const;

    for (const input of specialNameCases) {
      test(`should accept checkout names with ${input.id}`, async ({ page }) => {
        await checkoutPage.fillAndContinue(input.firstName, input.lastName, input.postalCode);

        await expect(page).toHaveURL(/checkout-step-two\.html/);
        await checkoutPage.finish();
        expect(await checkoutPage.getSuccessMessage()).toBe(selectors.checkout.successMessage);
      });
    }

    test('should handle leading and trailing spaces in name fields (trimming behavior)', async ({ page }) => {
      const firstName = '  Ana  ';
      const lastName = '  Silva  ';

      await checkoutPage.fillInformation(firstName, lastName, '12345');

      expect(await checkoutPage.getFirstNameValue()).toBe(firstName);
      expect(await checkoutPage.getLastNameValue()).toBe(lastName);

      await checkoutPage.continue();
      await expect(page).toHaveURL(/checkout-step-two\.html/);

      await checkoutPage.finish();
      expect(await checkoutPage.getSuccessMessage()).toBe(selectors.checkout.successMessage);
    });
  });

  test.describe('Edge cases & state persistence', () => {
    test('should redirect unauthenticated access to inventory back to login', async ({ page }) => {
      await page.goto(`${selectors.url}/inventory.html`);

      await expect(page).toHaveURL(/saucedemo\.com\/?$/);
      expect(await loginPage.isDisplayed()).toBe(true);
      expect(await loginPage.getErrorMessage()).toMatch(/You can only access .* when you are logged in/i);
    });

    test('should keep cart count after page reload', async ({ page }) => {
      await loginPage.navigate();
      await loginPage.login(validUser.username, validUser.password);

      await productsPage.addProductToCart(products.backpack);
      await productsPage.addProductToCart(products.bikeLight);
      expect(await productsPage.getCartCount()).toBe(2);

      await page.reload();
      await expect(productsPage.title).toHaveText('Products');
      expect(await productsPage.getCartCount()).toBe(2);
    });

    test('should not restore session via browser Back after logout', async ({ page }) => {
      await loginPage.navigate();
      await loginPage.login(validUser.username, validUser.password);
      await expect(page).toHaveURL(/inventory\.html/);

      await productsPage.logout();
      await expect(page).toHaveURL(/saucedemo\.com\/?$/);
      expect(await loginPage.isDisplayed()).toBe(true);

      await page.goBack();
      await expect(page).not.toHaveURL(/inventory\.html/);
      expect(await loginPage.isDisplayed()).toBe(true);
      expect(await productsPage.isDisplayed()).toBe(false);
    });
  });
});
