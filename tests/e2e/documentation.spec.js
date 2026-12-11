import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

test('project HTML works from disk with responsive layout and interactive architecture and roadmap', async ({
  page,
}) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(pathToFileURL(path.resolve('docs/project.html')).href);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Твоя вселенная.');
  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      `${width}px`,
    ).toBe(true);
  }
  await page.getByRole('button', { name: 'Data Сохранение и миграции' }).click();
  await expect(page.locator('#arch-detail')).toContainText('orbit-repository.js');
  await page.getByRole('button', { name: 'Далее', exact: true }).click();
  await expect(page.locator('.phase:visible')).toHaveCount(2);
  await page.getByRole('button', { name: 'Готово', exact: true }).click();
  await expect(page.locator('.phase:visible')).toHaveCount(2);
  await page.getByRole('button', { name: 'В перспективе', exact: true }).click();
  await expect(page.locator('.phase:visible')).toHaveCount(1);
  await page.getByRole('button', { name: 'Всё', exact: true }).click();
  await expect(page.locator('.phase:visible')).toHaveCount(5);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() => {
    document.activeElement?.blur();
    window.scrollTo(0, 0);
  });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.screenshot({ path: 'artifacts/project-desktop.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: 'artifacts/project-mobile.png', fullPage: true });
  expect(errors).toEqual([]);
});
