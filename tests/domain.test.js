import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  freshState,
  createHabit,
  startSession,
  pauseSession,
  finishSession,
  remaining,
  refresh,
  splitDays,
  stageFor,
  editHabit,
  changeItem,
  archiveHabit,
  parseBackup,
  exportBackup,
  metrics,
  validateState,
} from '../src/domain/model/index.js';
import { OrbitRepository, STORAGE_KEY } from '../src/data/repositories/orbit-repository.js';
import { ITEMS } from '../src/domain/model/catalog.js';

const at = Date.parse('2026-12-09T10:00:00Z');
function setup(goal = 25) {
  const s = freshState(at);
  s.zone = 'Europe/Moscow';
  createHabit(s, { name: 'Читать', type: 'rock', goal }, at);
  return s;
}
function complete(s, minutes = 25, start = at) {
  s.duration = minutes;
  startSession(s, start);
  return finishSession(s, 'natural', start + minutes * 60000);
}

test('First launch contains no demo currency, history or demo completion path', () => {
  const s = freshState();
  assert.equal(s.energy, 0);
  assert.equal('screen' in s, false);
  assert.deepEqual(s.habits, []);
  assert.deepEqual(s.sessions, []);
});
test('First daily goal grants base energy, goal, mission and unique first achievements', () => {
  const s = setup();
  const r = complete(s);
  assert.equal(r.energy, 50);
  assert.equal(s.energy, 125);
  assert.equal(s.habits[0].today, 25);
  assert(s.owned.includes('crystal'));
  assert.equal(r.bonuses.length, 4);
  const energy = s.energy;
  assert.equal(finishSession(s), null);
  assert.equal(s.energy, energy);
  complete(s, 25, at + 3600000);
  assert.equal(s.energy, energy + 50);
  assert.equal(metrics(s).goals, 1);
});
test('Early finish under a minute gives nothing, full minutes only earn base energy', () => {
  const s = setup();
  startSession(s, at);
  finishSession(s, 'partial', at + 59000);
  assert.equal(s.energy, 0);
  assert.equal(s.sessions.length, 0);
  startSession(s, at + 60000);
  const r = finishSession(s, 'partial', at + 185000);
  assert.equal(r.minutes, 2);
  assert.equal(r.energy, 4);
  assert.equal(stageFor(s.habits[0].total), 0);
});
test('Natural completion cannot be used to bypass waiting', () => {
  const s = setup();
  startSession(s, at);
  assert.throws(() => finishSession(s, 'natural', at + 1000));
  assert(s.session);
});
test('Pause survives round trip and excludes all paused time', () => {
  let s = setup();
  startSession(s, at);
  pauseSession(s, at + 125000);
  const left = s.session.remaining;
  s = validateState(JSON.parse(JSON.stringify(s)));
  assert.equal(remaining(s.session, at + 999999), left);
  pauseSession(s, at + 7200000);
  finishSession(s, 'partial', at + 7260000);
  assert.equal(s.result.minutes, 3);
  assert.equal(Math.floor(s.sessions[0].seconds), 185);
});
test('Deadline reconciles after app is closed, no extra reward for late resume', () => {
  const s = setup();
  startSession(s, at);
  const restored = validateState(JSON.parse(JSON.stringify(s)));
  assert.equal(remaining(restored.session, at + 7200000), 0);
  finishSession(restored, 'natural', at + 7200000);
  assert.equal(restored.result.minutes, 25);
  assert.equal(restored.sessions[0].seconds, 1500);
});
test('Focus across midnight is split into the correct local days', () => {
  const start = Date.parse('2026-12-09T20:50:00Z'),
    s = setup();
  complete(s, 25, start);
  assert.equal(s.sessions.length, 2);
  assert.equal(s.sessions.find((e) => e.date === '2026-12-09').minutes, 10);
  assert.equal(s.sessions.find((e) => e.date === '2026-12-10').minutes, 15);
  assert.equal(metrics(s).minutes, 25);
  assert.equal(new Set(s.sessions.map((s) => s.rootId)).size, 1);
  refresh(s, start + 25 * 60000);
  assert.equal(s.habits[0].today, 15);
});
test('DST boundary splits by local calendar instead of assuming 24-hour days', () => {
  const b = splitDays(
    [{ start: Date.parse('2026-03-28T22:30:00Z'), end: Date.parse('2026-03-29T03:30:00Z') }],
    'Europe/Berlin',
  );
  assert.equal(b.length, 2);
  assert.equal(b[0].seconds, 1800);
  assert.equal(b[1].seconds, 16200);
});
test('Editing target after activity applies tomorrow and cannot farm daily rewards', () => {
  const s = setup(50);
  complete(s, 25);
  const date = editHabit(
    s,
    s.habits[0].id,
    { name: 'Читать книгу', type: 'ice', goal: 15 },
    at + 3600000,
  );
  assert.equal(date, '2026-12-10');
  assert.equal(s.habits[0].goal, 50);
  assert.equal(metrics(s).goals, 0);
  complete(s, 25, at + 7200000);
  assert.equal(metrics(s).goals, 1);
  refresh(s, at + 86400000);
  assert.equal(s.habits[0].goal, 15);
  assert.equal(s.habits[0].today, 0);
});
test('Planets evolve by accumulated minutes, not repeated short sessions', () => {
  const s = setup();
  for (let i = 0; i < 14; i++) {
    startSession(s, at + i * 120000);
    finishSession(s, 'partial', at + i * 120000 + 60000);
  }
  assert.equal(stageFor(s.habits[0].total), 0);
  assert.equal(stageFor(75), 1);
  assert.equal(stageFor(175), 2);
  assert.equal(stageFor(350), 3);
});
test('Buying is exactly once, installation requires ownership, artifacts require achievements', () => {
  const s = setup();
  assert.throws(() => changeItem(s, 'buy', 'lamp'));
  assert.throws(() => changeItem(s, 'install', 'lamp'));
  assert.throws(() => changeItem(s, 'buy', 'crystal'));
  s.energy = 500;
  changeItem(s, 'buy', 'plant');
  assert.equal(s.energy, 320);
  changeItem(s, 'buy', 'plant');
  assert.equal(s.energy, 320);
  changeItem(s, 'install', 'plant');
  changeItem(s, 'install', 'plant');
  assert.deepEqual(s.installed, ['plant']);
  changeItem(s, 'uninstall', 'plant');
  assert.deepEqual(s.installed, []);
  assert(s.owned.includes('plant'));
});
test('Archiving preserves history and refuses the active timer habit', () => {
  const s = setup();
  complete(s);
  const id = s.selected;
  startSession(s, at + 3600000);
  assert.throws(() => archiveHabit(s, id));
  finishSession(s, 'partial', at + 3600000);
  archiveHabit(s, id);
  assert.equal(s.selected, null);
  assert.equal(s.sessions.length, 1);
  archiveHabit(s, id, false);
  assert.equal(s.selected, id);
});
test('Backups roundtrip, stop imported timer, reject malformed or duplicate records', () => {
  const s = setup();
  complete(s);
  startSession(s, at + 3600000);
  const restored = parseBackup(exportBackup(s));
  assert.equal(restored.energy, s.energy);
  assert.equal(restored.session, null);
  assert.equal('screen' in restored, false);
  assert.throws(() => parseBackup('{bad'));
  const bad = structuredClone(s);
  bad.energy = -1;
  assert.throws(() => validateState(bad));
  const duplicate = structuredClone(s);
  duplicate.sessions.push(duplicate.sessions[0]);
  assert.throws(() => validateState(duplicate));
  const corrupt = structuredClone(s);
  corrupt.habits[0].name = 'a'.repeat(81);
  assert.throws(() => validateState(corrupt));
});
test('Weekly expedition and day rewards happen once, achievements survive spending', () => {
  const s = setup();
  for (let i = 0; i < 6; i++) complete(s, 25, at + i * 3600000);
  assert.equal(Object.keys(s.claims).filter((k) => k.startsWith('expedition:')).length, 1);
  assert.equal(metrics(s).minutes, 150);
  const earned = structuredClone(s.achievements);
  s.energy = 1000;
  changeItem(s, 'buy', 'globe');
  assert.deepEqual(s.achievements, earned);
});
test('Chair cannot be purchased even with enough energy', () => {
  const s = setup();
  s.energy = 10000;
  assert(!ITEMS.some((item) => item.id === 'chair'));
  assert.throws(() => changeItem(s, 'buy', 'chair'), /Предмет не найден/);
  assert.equal(s.energy, 10000);
  assert(!s.owned.includes('chair'));
});
test('Old chair purchases and backups are refunded once without losing progress', () => {
  const s = setup();
  complete(s);
  s.energy = 350;
  s.owned.push('chair');
  s.installed.push('chair');
  s.category = 'furniture';
  const sessionCount = s.sessions.length,
    achievements = structuredClone(s.achievements);
  const migrated = validateState(s);
  assert.equal(migrated.energy, 1000);
  assert(!migrated.owned.includes('chair'));
  assert(!migrated.installed.includes('chair'));
  assert.equal('category' in migrated, false);
  assert.equal(migrated.sessions.length, sessionCount);
  assert.deepEqual(migrated.achievements, achievements);
  const twice = validateState(migrated);
  assert.equal(twice.energy, 1000);
  assert.equal(twice.bonuses.filter((b) => b.key === 'retired-item:chair').length, 1);
  assert.equal(parseBackup(exportBackup(s)).energy, 1000);
});
test('All three thematic artifacts unlock through real progress with breaks between days', () => {
  const s = setup();
  for (let i = 0; i < 7; i++) complete(s, 100, at + i * 2 * 86400000);
  assert.equal(metrics(s).goalDays, 7);
  assert.equal(metrics(s).minutes, 700);
  for (const id of ['crystal', 'atlas', 'comet']) {
    assert(s.owned.includes(id));
    changeItem(s, 'install', id);
    assert(s.installed.includes(id));
  }
  assert(s.achievements['seven-days']);
  assert(s.achievements['ten-hours']);
  assert(s.achievements.moon);
});
test('Durable store serializes transactions and publishes only committed data', async () => {
  const data = new Map(),
    adapter = {
      async get(k) {
        return data.get(k) || null;
      },
      async set(k, v) {
        data.set(k, v);
      },
    };
  const store = new OrbitRepository(adapter);
  await store.load();
  await Promise.all([
    store.transact((s) => {
      s.energy += 10;
    }),
    store.transact((s) => {
      s.energy += 20;
    }),
  ]);
  assert.equal(store.state.energy, 30);
  assert.equal(store.state.revision, 2);
  const restored = new OrbitRepository(adapter);
  await restored.load();
  assert.equal(restored.state.energy, 30);
  adapter.set = async () => {
    throw new Error('disk full');
  };
  await assert.rejects(
    store.transact((s) => {
      s.energy += 99;
    }),
  );
  assert.equal(store.state.energy, 30);
});
test('Corrupt primary recovers previous durable snapshot instead of clearing progress', async () => {
  const s = setup();
  complete(s);
  const data = new Map([
    [STORAGE_KEY, '{bad'],
    [STORAGE_KEY + '-previous', JSON.stringify(s)],
  ]);
  const store = new OrbitRepository({
    async get(k) {
      return data.get(k);
    },
    async set(k, v) {
      data.set(k, v);
    },
  });
  await store.load();
  assert(store.recovered);
  assert.equal(store.state.energy, 125);
  await store.transact((s) => {
    s.sound = true;
  });
  assert(store.state.sound);
  assert.equal(JSON.parse(data.get(STORAGE_KEY)).data.energy, 125);
});
