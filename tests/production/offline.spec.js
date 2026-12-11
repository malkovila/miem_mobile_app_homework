import { test, expect } from '@playwright/test';
test('built application starts, edits and restores without any network', async ({
  page,
  context,
}) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(page.locator('.orb-device')).toHaveAttribute('data-screen', 'welcome');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller)
      await new Promise((r) =>
        navigator.serviceWorker.addEventListener('controllerchange', r, { once: true }),
      );
  });
  await context.setOffline(true);
  await page.reload();
  await page.getByRole('button', { name: 'Создать орбиту', exact: true }).click();
  await page.getByLabel('Название привычки').fill('Читать без сети');
  await page.locator('[data-action="save-habit"]').click();
  await expect(page.locator('.orb-device')).toHaveAttribute('data-screen', 'habit');
  await page.reload();
  await expect(page.locator('.orb-habit-head')).toContainText('Читать без сети');
  await page.locator('.orb-nav [data-to="room"]').click();
  await expect(page.locator('.orb-cabin-art')).toBeVisible();
  expect(errors).toEqual([]);
});
