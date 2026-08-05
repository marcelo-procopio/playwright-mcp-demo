import { test, expect } from '@playwright/test';
import { LoginPage } from '../pages/LoginPage';

/**
 * Spec intencional para visualizar screenshot/vídeo no relatório HTML.
 * Remova este arquivo quando não precisar mais da evidência de falha.
 */
test.describe('Demo Failure', () => {
  test('should fail on purpose to capture screenshot evidence', async ({ page }) => {
    const loginPage = new LoginPage(page);

    await loginPage.navigate();
    await loginPage.login('standard_user', 'secret_sauce');

    await expect(page.locator('.title')).toHaveText('This assertion will fail on purpose');
  });
});
