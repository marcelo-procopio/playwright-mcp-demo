import { test, expect } from '@playwright/test';
import { LoginPage } from '../pages/LoginPage';
import { ProductsPage } from '../pages/ProductsPage';
import { CheckoutPage } from '../pages/CheckoutPage';
import selectors from '../selectors.json';

test.describe('E2E Checkout', () => {
  test('should complete purchase with 2 products', async ({ page }) => {
    const loginPage = new LoginPage(page);
    const productsPage = new ProductsPage(page);
    const checkoutPage = new CheckoutPage(page);

    await loginPage.navigate();
    await loginPage.login('standard_user', 'secret_sauce');

    await productsPage.addProductToCart('Sauce Labs Backpack');
    await productsPage.addProductToCart('Sauce Labs Bike Light');
    await productsPage.goToCheckout();

    await checkoutPage.fillAndContinue('John', 'Doe', '12345');
    await checkoutPage.finish();

    const successMessage = await checkoutPage.getSuccessMessage();
    expect(successMessage).toBe(selectors.checkout.successMessage);
  });
});
