import { test, expect } from '@playwright/test';
import { readdir, readFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import {
  freshState,
  createHabit,
  refresh,
  dayKey,
  offsetDay,
} from '../../src/domain/model/index.js';

test('home preserves the original concept composition, colors and typography', async ({
  page,
  context,
}) => {
  const at = Date.parse('2026-12-09T10:00:00Z');
  await page.clock.install({ time: new Date(at) });
  const s = freshState(at);
  s.zone = 'Europe/Moscow';
  s.energy = 340;
  s.screen = 'room';
  s.owned = ['lamp'];
  s.installed = [];
  s.reduced = true;
  const samples = [
    ['Читать каждый день', 'rock', 25, 10, 140],
    ['Изучать новое', 'ice', 50, 25, 50],
    ['Время без экрана', 'sand', 15, 15, 185],
  ];
  for (const [name, type, goal, today, past] of samples) {
    const h = createHabit(s, { name, type, goal }, at);
    for (const [i, minutes] of [today, Math.min(past, 120), Math.max(0, past - 120)].entries())
      if (minutes)
        s.sessions.push({
          id: `${h.id}:${i}`,
          rootId: `${h.id}-${i}`,
          habit: h.id,
          name,
          type,
          seconds: minutes * 60,
          minutes,
          date: offsetDay(dayKey(at, s.zone), -i),
          time: '13:10',
          startedAt: at,
          endedAt: at,
          goal,
        });
  }
  s.selected = s.habits[0].id;
  s.screen = 'room';
  refresh(s, at);
  await page.addInitScript((s) => localStorage.setItem('orbit-state-v3', JSON.stringify(s)), s);
  await page.goto('/');
  await expect(page.locator('.orb-device')).toHaveAttribute('data-screen', 'room');
  await expect(page.locator('.orb-nav')).toContainText('Главная');
  await expect(page.locator('.orb-nav')).toContainText('Орбиты');
  await expect(page.locator('.orb-nav')).toContainText('Таймер');
  await page
    .locator('.orb-cabin-art')
    .evaluate(() => Promise.all([...document.images].map((i) => i.decode().catch(() => {}))));
  const dirs = await readdir('..', { withFileTypes: true });
  let source;
  for (const d of dirs.filter((d) => d.isDirectory() && d.name !== '__MACOSX')) {
    try {
      source = await readFile(path.join('..', d.name, 'work', 'orbit-opal.html'), 'utf8');
      break;
    } catch {
      /* Continue searching other concept directories. */
    }
  }
  if (!source) {
    test.skip(true, 'Original concept is not part of this checkout.');
    return;
  }
  const reference = await context.newPage();
  await reference.clock.install({ time: new Date(at) });
  await reference.setContent(
    '<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1">' + source,
  );
  await reference.addStyleTag({
    content:
      'html,body{margin:0;background:#0c0c0f} #orbit-prototype *,#orbit-prototype *::before,#orbit-prototype *::after{animation:none!important;transition:none!important}',
  });
  await reference.evaluate(async () => {
    for (const style of document.querySelectorAll('style')) {
      const url = style.textContent.match(/data:image\/jpeg;base64,[^"\s)]+/);
      if (url) {
        const image = new Image();
        image.src = url[0];
        await image.decode();
      }
    }
    const img = new Image();
    img.src = '/cabin.jpg';
    await img.decode().catch(() => {});
  });
  // Both renders use the unmodified source stylesheet and the identical JPEG.
  const original = await reference.screenshot(),
    actual = await page.screenshot();
  await mkdir('artifacts', { recursive: true });
  await writeFile('artifacts/concept-home.png', original);
  await writeFile('artifacts/orbit-home.png', actual);
  const a = await sharp(original).removeAlpha().raw().toBuffer(),
    b = await sharp(actual).removeAlpha().raw().toBuffer();
  expect(a.length).toBe(b.length);
  let different = 0;
  for (let i = 0; i < a.length; i += 3)
    if (
      Math.max(
        Math.abs(a[i] - b[i]),
        Math.abs(a[i + 1] - b[i + 1]),
        Math.abs(a[i + 2] - b[i + 2]),
      ) > 16
    )
      different++;
  const fraction = different / (a.length / 3);
  await writeFile(
    'artifacts/design-fidelity.json',
    JSON.stringify({ differentPixelsFraction: fraction, threshold: 0.001 }, null, 2),
  );
  expect(fraction).toBeLessThan(0.001);
  const screens = { home: fraction };
  for (const name of ['orbits', 'timer']) {
    await page.locator(`.orb-nav [data-to="${name}"]`).click();
    await expect(page.locator('.orb-device')).toHaveAttribute('data-screen', name);
    await reference.locator(`.orb-nav [data-to="${name}"]`).click();
    const expected = await reference.screenshot(),
      rendered = await page.screenshot();
    await writeFile(`artifacts/concept-${name}.png`, expected);
    await writeFile(`artifacts/orbit-${name}.png`, rendered);
    const x = await sharp(expected).removeAlpha().raw().toBuffer(),
      y = await sharp(rendered).removeAlpha().raw().toBuffer();
    let delta = 0;
    for (let i = 0; i < x.length; i += 3)
      if (
        Math.max(
          Math.abs(x[i] - y[i]),
          Math.abs(x[i + 1] - y[i + 1]),
          Math.abs(x[i + 2] - y[i + 2]),
        ) > 16
      )
        delta++;
    screens[name] = delta / (x.length / 3);
    expect(screens[name], name + ' fidelity').toBeLessThan(0.001);
  }
  await writeFile(
    'artifacts/design-fidelity.json',
    JSON.stringify({ differentPixelsFraction: fraction, screens, threshold: 0.001 }, null, 2),
  );
  await reference.close();
});
