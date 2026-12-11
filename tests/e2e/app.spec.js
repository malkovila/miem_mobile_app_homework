import { test, expect } from '@playwright/test';
import {
  freshState,
  createHabit,
  startSession,
  finishSession,
} from '../../src/domain/model/index.js';
import { readFile } from 'node:fs/promises';
const at = Date.parse('2026-12-09T10:00:00Z');
async function seed(page, state) {
  await page.addInitScript((value) => {
    if (!localStorage.getItem('orbit-state-v3'))
      localStorage.setItem('orbit-state-v3', JSON.stringify(value));
  }, state);
}
async function create(page, name = 'Читать каждый день') {
  await page.getByRole('button', { name: 'Создать орбиту', exact: true }).click();
  await page.getByLabel('Название привычки').fill(name);
  await page.locator('[data-action="save-habit"]').click();
  await expect(page.locator('.orb-device')).toHaveAttribute('data-screen', 'habit');
}
async function nav(page, to) {
  await page.locator(`.orb-nav [data-to="${to}"]`).click();
}
test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: new Date(at) });
});

test('real onboarding, empty validation and planet selection', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Твоя первая')).toBeVisible();
  await page.getByRole('button', { name: 'Создать орбиту', exact: true }).click();
  await page.locator('[data-action="save-habit"]').click();
  await expect(page.getByRole('alert')).toHaveText('Введите название привычки.');
  await page.getByLabel('Название привычки').fill('Изучать новое');
  await page.locator('[data-action="goal"][data-value="50"]').click();
  await page.locator('[data-action="planet-type"][data-id="ice"]').click();
  await page.locator('[data-action="save-habit"]').click();
  await expect(page.locator('.orb-goal-head')).toContainText('/ 50 мин');
  await expect(page.locator('.orb-habit-head')).toContainText('Нива');
  await page.reload();
  await expect(page.locator('.orb-habit-head')).toContainText('Изучать новое');
});
test('timer, pause, reload, resume, completion, reward and daily goal', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await create(page);
  await nav(page, 'timer');
  await page.getByRole('button', { name: 'Начать фокус' }).click();
  await expect(page.locator('.orb-session-status')).toHaveText('Сессия идёт');
  await page.clock.fastForward(120000);
  await page.locator('[data-action="pause"]').click();
  await expect(page.locator('.orb-session-status')).toHaveText('Сессия на паузе');
  await page.clock.fastForward(600000);
  await expect(page.locator('.orb-clock-readable')).toHaveText('23:00');
  await page.reload();
  await expect(page.locator('.orb-session-status')).toContainText('на паузе');
  await page.locator('[data-action="pause"]').click();
  await expect(page.locator('.orb-session-status')).toHaveText('Сессия идёт');
  await page.clock.fastForward(23 * 60000);
  await expect(page.locator('.orb-device')).toHaveAttribute('data-screen', 'result');
  await expect(page.locator('.orb-reward')).toContainText('+125');
  await page.getByRole('button', { name: 'Награды · 4' }).click();
  await expect(page.getByRole('dialog')).toContainText('Первый рассвет');
  await page.getByRole('button', { name: 'Закрыть', exact: true }).click();
  await page.getByRole('button', { name: 'На главную', exact: true }).click();
  await expect(page.locator('.orb-quick')).toContainText('Цель на сегодня выполнена');
  expect(errors).toEqual([]);
});
test('closed running timer completes once after reopening', async ({ page }) => {
  const state = freshState(at);
  state.zone = 'Europe/Moscow';
  createHabit(state, { name: 'Чтение', type: 'rock', goal: 25 }, at);
  startSession(state, at - 30 * 60000);
  await seed(page, state);
  await page.goto('/');
  await expect(page.locator('.orb-reward')).toContainText('+125');
  await page.reload();
  await expect(page.locator('.orb-device')).toHaveAttribute('data-screen', 'room');
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem('orbit-state-v3')).data.energy),
  ).toBe(125);
});
test('purchases, free collectible, installing and removal appear in cabin', async ({ page }) => {
  const state = freshState(at);
  state.zone = 'Europe/Moscow';
  createHabit(state, { name: 'Чтение', type: 'rock', goal: 25 }, at);
  startSession(state, at - 25 * 60000);
  finishSession(state, 'natural', at);
  state.screen = 'room';
  await seed(page, state);
  await page.goto('/');
  await page.locator('.orb-shortcut.cabin').click();
  await expect(page.locator('[data-action="item"][data-id="chair"]')).toHaveCount(0);
  await page.locator('[data-action="item"][data-id="light"]').click();
  await expect(page.locator('[data-action="buy"]')).toBeDisabled();
  await page.getByRole('button', { name: 'Закрыть', exact: true }).click();
  await page.locator('[data-action="item"][data-id="lamp"]').click();
  await page.locator('[data-action="buy"]').click();
  await page.locator('[data-action="install"]').click();
  await expect(page.locator('.orb-room-preview .orb-installed-object.lamp')).toHaveCount(1);
  await page.locator('[data-action="item"][data-id="crystal"]').click();
  await page.locator('[data-action="install"]').click();
  await nav(page, 'room');
  await expect(page.locator('.orb-cabin-art .orb-installed-object.crystal')).toHaveCount(1);
});
test('history and atlas show earned data, settings persist', async ({ page }) => {
  const state = freshState(at);
  state.zone = 'Europe/Moscow';
  createHabit(state, { name: 'Чтение', type: 'rock', goal: 25 }, at);
  startSession(state, at - 25 * 60000);
  finishSession(state, 'natural', at);
  state.screen = 'room';
  await seed(page, state);
  await page.goto('/');
  await page.locator('.orb-shortcut.history').click();
  await expect(page.locator('.orb-history-total')).toHaveText('25 мин');
  await page.getByRole('button', { name: 'Этот месяц', exact: true }).click();
  await expect(page.locator('.orb-log')).toHaveCount(1);
  await nav(page, 'room');
  await page.getByRole('button', { name: 'Профиль', exact: true }).click();
  await page.locator('[data-setting="reduced"]').check();
  await page.locator('[data-to="atlas"]').click();
  await expect(page.locator('.orb-achievement:not(.is-locked)')).toHaveCount(3);
  await page.reload();
  await expect(page.locator('.orb-device')).toHaveClass(/orb-reduced/);
});
test('archive, restore and escaped user names', async ({ page }) => {
  await page.goto('/');
  await create(page, '<script>alert(1)</script>');
  await expect(page.locator('.orb-habit-head')).toContainText('<script>alert(1)</script>');
  expect(await page.locator('.orb-habit-head script').count()).toBe(0);
  await page.getByRole('button', { name: 'Редактировать привычку' }).click();
  await page.getByRole('button', { name: 'В архив', exact: true }).click();
  await page.locator('[data-action="archive-habit"]').click();
  await expect(page.getByRole('heading', { name: 'Первая орбита' })).toBeVisible();
  await nav(page, 'room');
  await page.getByRole('button', { name: 'Профиль', exact: true }).click();
  await page.locator('[data-to="archive"]').click();
  await page.locator('[data-action="restore-habit"]').click();
  await expect(page.locator('.orb-device')).toHaveAttribute('data-screen', 'orbits');
  await expect(page.locator('.orb-rule-foot')).toContainText('<script>alert(1)</script>');
});
test('backup download, preview and restore with explicit confirmation', async ({ page }) => {
  await page.goto('/');
  await create(page);
  await nav(page, 'room');
  await page.getByRole('button', { name: 'Профиль', exact: true }).click();
  const download = page.waitForEvent('download');
  await page.locator('[data-action="export"]').click();
  const file = await download;
  const text = await readFile(await file.path(), 'utf8');
  expect(JSON.parse(text).state.habits.length).toBe(1);
  await page
    .locator('#backup-file')
    .setInputFiles({ name: 'orbit.json', mimeType: 'application/json', buffer: Buffer.from(text) });
  await expect(page.getByRole('dialog')).toContainText('Текущий прогресс будет заменён');
  await page.locator('[data-action="confirm-import"]').click();
  await expect(page.locator('.orb-device')).toHaveAttribute('data-screen', 'room');
  await page.locator('#backup-file').setInputFiles({
    name: 'invalid.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{bad'),
  });
  await expect(page.locator('.orb-toast')).toContainText('Не удалось прочитать');
});
test('all main screens fit narrow mobile width without document overflow', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/');
  await create(
    page,
    'Очень длинное название привычки, которое должно аккуратно переноситься в карточке',
  );
  for (const to of ['room', 'orbits', 'timer']) {
    await nav(page, to);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await expect(page.locator('.orb-nav')).toBeVisible();
  }
  await page.screenshot({ path: 'artifacts/orbit-mobile-320.png' });
});
test('older WebViews can create and persist habits without randomUUID or structuredClone', async ({
  page,
}) => {
  await page.addInitScript(() => {
    globalThis.structuredClone = undefined;
    Object.defineProperty(globalThis.crypto, 'randomUUID', {
      value: undefined,
      configurable: true,
    });
  });
  await page.goto('/');
  await create(page, 'Читать в своём ритме');
  await page.reload();
  await expect(page.locator('.orb-habit-head')).toContainText('Читать в своём ритме');
  const id = await page.evaluate(
    () => JSON.parse(localStorage.getItem('orbit-state-v3')).data.habits[0].id,
  );
  expect(id).toMatch(/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/);
});
test('chair is removed from old saves and the shop while other objects remain available', async ({
  page,
}) => {
  const state = freshState(at);
  state.zone = 'Europe/Moscow';
  createHabit(state, { name: 'Чтение', type: 'rock', goal: 25 }, at);
  state.energy = 350;
  state.owned = ['chair'];
  state.installed = ['chair'];
  state.screen = 'shop';
  state.category = 'furniture';
  await seed(page, state);
  await page.goto('/');
  await expect(page.getByText('Баланс: 1000 энергии')).toBeVisible();
  await expect(page.locator('[data-action="item"][data-id="chair"]')).toHaveCount(0);
  await expect(page.locator('.orb-installed-object.chair')).toHaveCount(0);
  await expect(page.locator('[data-action="category"][data-id="furniture"]')).toHaveCount(0);
  for (const id of ['lamp', 'plant', 'light', 'globe'])
    await expect(page.locator(`[data-action="item"][data-id="${id}"]`)).toHaveCount(1);
  await page.locator('[data-action="item"][data-id="lamp"]').click();
  await page.locator('[data-action="buy"]').click();
  await page.reload();
  await expect(page.getByText('Баланс: 880 энергии')).toBeVisible();
});
