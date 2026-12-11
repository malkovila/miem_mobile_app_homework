import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OrbitRepository, STORAGE_KEY } from '../src/data/repositories/orbit-repository.js';
import { createOrbitUseCases } from '../src/domain/use-cases/orbit-use-cases.js';
import { OrbitViewModel } from '../src/ui/orbit-view-model.js';
import { freshState, createHabit, startSession, finishSession } from '../src/domain/model/index.js';
import { UnsupportedRecordError } from '../src/core/errors.js';

const at = Date.parse('2026-12-09T10:00:00Z');
function source(seed) {
  const values = new Map(seed ? [[STORAGE_KEY, JSON.stringify(seed)]] : []);
  return {
    values,
    async get(key) {
      return values.get(key) ?? null;
    },
    async set(key, value) {
      values.set(key, value);
    },
  };
}
function scheduler() {
  const tasks = new Map();
  let id = 0;
  return {
    tasks,
    setTimeout(fn) {
      tasks.set(++id, fn);
      return id;
    },
    clearTimeout(key) {
      tasks.delete(key);
    },
  };
}
async function fixture({ seed, platform = {} } = {}) {
  const clock = {
      value: at,
      now() {
        return this.value;
      },
    },
    storage = source(seed),
    tasks = scheduler();
  const repository = new OrbitRepository(storage, { clock });
  await repository.load();
  const useCases = createOrbitUseCases(repository, clock);
  const gateway = {
    capabilities: { notifications: false },
    audio: { sync() {}, dispose() {} },
    notifications: {
      async requestPermission() {
        return true;
      },
      async syncTimer() {},
      async syncReminders() {},
    },
    haptics: { async success() {} },
    backup: { async share() {} },
    lifecycle: { async minimize() {} },
    ...platform,
  };
  const vm = new OrbitViewModel({ useCases, clock, platform: gateway, scheduler: tasks });
  return { clock, storage, repository, useCases, tasks, vm };
}

test('legacy v3 migrates to v4 without changing history, balance, timer, reminders or selection', async () => {
  const legacy = freshState(at);
  legacy.zone = 'Europe/Moscow';
  createHabit(legacy, { name: 'Чтение', goal: 25, type: 'ice' }, at);
  startSession(legacy, at - 25 * 60000);
  finishSession(legacy, 'natural', at);
  startSession(legacy, at);
  legacy.screen = 'focus';
  legacy.week = 'month';
  legacy.habits[0].reminder = { enabled: true, time: '09:00', days: [1, 3, 5] };
  const { repository, storage, vm } = await fixture({ seed: legacy });
  const before = repository.state;
  await repository.savePresentation({ week: 'week' });
  const record = JSON.parse(storage.values.get(STORAGE_KEY));
  assert.equal(record.formatVersion, 4);
  assert.equal(record.data.energy, legacy.energy);
  assert(!('screen' in record.data));
  assert(!('result' in record.data));
  assert(!('today' in record.data.habits[0]));
  const restored = new OrbitRepository(storage, { clock: { now: () => at } });
  await restored.load();
  for (const key of [
    'habits',
    'sessions',
    'energy',
    'session',
    'selected',
    'claims',
    'achievements',
    'owned',
  ])
    assert.deepEqual(restored.state[key], before[key], key);
  assert.equal(restored.presentation.screen, 'focus');
  assert.equal(restored.state.day, '2026-12-09');
  vm.dispose();
  restored.dispose();
});

test('repository and UiState cannot be mutated outside their owner', async () => {
  const { repository, vm, useCases } = await fixture();
  assert.throws(() => {
    repository.state.energy = 900;
  }, TypeError);
  await useCases.createHabit({ name: 'Read', goal: 25, type: 'rock' });
  assert.throws(() => {
    vm.state.habits[0].name = 'Changed';
  }, TypeError);
  assert.throws(() => {
    repository.presentation.screen = 'shop';
  }, TypeError);
  assert.equal(repository.state.energy, 0);
  vm.dispose();
});

test('failed primary write preserves published state and does not poison subsequent commands', async () => {
  const { repository, storage, vm, useCases } = await fixture();
  await useCases.createHabit({ name: 'Read', goal: 25, type: 'rock' });
  const before = repository.state,
    set = storage.set.bind(storage);
  let published = 0;
  repository.subscribe(() => published++);
  storage.set = async (key, value) => {
    if (key === STORAGE_KEY) throw new Error('disk full');
    await set(key, value);
  };
  await assert.rejects(useCases.startSession());
  assert.equal(repository.state, before);
  assert.equal(published, 0);
  await assert.rejects(vm.navigate('shop'));
  assert.equal(vm.state.screen, 'welcome');
  storage.set = set;
  await vm.start();
  assert(repository.state.session);
  assert.equal(vm.state.screen, 'focus');
  vm.dispose();
});

test('observer and error reporter failures cannot roll back a successful durable commit', async () => {
  const storage = source();
  const repository = new OrbitRepository(storage, {
    report() {
      throw new Error('report failed');
    },
  });
  await repository.load();
  repository.subscribe(() => {
    throw new Error('broken observer');
  });
  await repository.transact((s) => {
    s.sound = true;
  });
  assert.equal(repository.state.sound, true);
  assert.equal(JSON.parse(storage.values.get(STORAGE_KEY)).data.sound, true);
  repository.dispose();
});

test('future storage format is refused without replacing it with previous data', async () => {
  const storage = source({ formatVersion: 999, data: {} });
  storage.values.set(`${STORAGE_KEY}-previous`, JSON.stringify(freshState(at)));
  const before = storage.values.get(STORAGE_KEY);
  await assert.rejects(new OrbitRepository(storage).load(), UnsupportedRecordError);
  assert.equal(storage.values.get(STORAGE_KEY), before);
});

test('background produces no timer callbacks; resume finishes once and disposal releases subscriptions', async () => {
  const { vm, useCases, clock, tasks, repository } = await fixture();
  await vm.saveHabit({ name: 'Read', goal: 25, type: 'rock' });
  await vm.start();
  await vm.setActive(false);
  assert.equal(tasks.tasks.size, 0);
  clock.value += 30 * 60000;
  assert(repository.state.session);
  await Promise.all([vm.setActive(true), vm.reconcile(), vm.reconcile()]);
  assert.equal(vm.state.energy, 125);
  assert.equal(vm.state.screen, 'result');
  assert.equal(vm.state.sessions.length, 1);
  let events = 0;
  vm.subscribe(() => events++);
  vm.dispose();
  assert.equal(tasks.tasks.size, 0);
  await useCases.setSetting('reduced', true);
  assert.equal(events, 0);
});

test('paused timer survives background and excludes time while suspended', async () => {
  const { vm, clock } = await fixture();
  await vm.saveHabit({ name: 'Read', goal: 25, type: 'rock' });
  await vm.start();
  clock.value += 120000;
  await vm.pause();
  await vm.setActive(false);
  clock.value += 3600000;
  await vm.setActive(true);
  assert.equal(vm.state.session.remaining, 23 * 60);
  assert.equal(vm.state.energy, 0);
  await vm.pause();
  clock.value += 23 * 60000;
  await vm.reconcile();
  assert.equal(vm.state.energy, 125);
  vm.dispose();
});

test('notification and haptic failure surface a notice while committed progress remains available', async () => {
  const { vm, clock } = await fixture({
    platform: {
      capabilities: { notifications: true },
      notifications: {
        async requestPermission() {
          throw new Error('permission unavailable');
        },
        async syncTimer() {
          throw new Error('notifications unavailable');
        },
        async syncReminders() {},
      },
      haptics: {
        async success() {
          throw new Error('haptics unavailable');
        },
      },
    },
  });
  await vm.saveHabit({ name: 'Read', goal: 25, type: 'rock' });
  await vm.start();
  assert.equal(vm.state.screen, 'focus');
  assert(vm.state.notice);
  clock.value += 25 * 60000;
  await vm.reconcile();
  assert.equal(vm.state.energy, 125);
  assert.equal(vm.state.screen, 'result');
  vm.dispose();
});

test('a stale preview cannot replace an active session', async () => {
  const { vm, useCases } = await fixture();
  await vm.saveHabit({ name: 'Read', goal: 25, type: 'rock' });
  vm.previewBackup(useCases.exportBackup());
  await vm.start();
  await assert.rejects(vm.importBackup());
  assert(vm.state.session);
  vm.dispose();
});
