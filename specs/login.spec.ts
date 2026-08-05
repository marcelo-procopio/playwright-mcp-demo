import { test, expect } from '@playwright/test';
import { LoginPage } from '../pages/LoginPage';
import users from '../data/users.json';

const loginSuiteIds = new Set(['valid_user', 'incorrect_password', 'locked_out_user']);
const loginUsers = users.filter((user) => loginSuiteIds.has(user.id));

test.describe('Login', () => {
  let loginPage: LoginPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    await loginPage.navigate();
  });

  for (const user of loginUsers) {
    test(`should handle login for ${user.id}`, async ({ page }) => {
      await loginPage.login(user.username, user.password);

      if (user.shouldSucceed) {
        await expect(page).toHaveURL(/.*inventory\.html/);
        await expect(page.locator('.title')).toHaveText('Products');
      } else {
        const errorMessage = await loginPage.getErrorMessage();
        expect(errorMessage).toBe(user.expectedError);
      }
    });
  }
});
