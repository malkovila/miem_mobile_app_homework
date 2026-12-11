import { TYPES, ITEMS } from './catalog.js';
import { VERSION } from './state.js';
import { clone, fail } from '../../core/primitives.js';
import { dayKey } from './time.js';
import { refresh } from './selectors.js';
export function validateState(input, now = Date.now()) {
  if (
    !input ||
    input.version !== VERSION ||
    !Array.isArray(input.habits) ||
    !Array.isArray(input.sessions)
  )
    fail('Неподдерживаемый формат резервной копии.');
  const s = clone(input);
  for (const key of ['screen', 'week', 'category']) delete s[key];
  const forbidden = (value) => {
    if (!value || typeof value !== 'object') return false;
    return Object.entries(value).some(
      ([k, v]) => ['__proto__', 'constructor', 'prototype'].includes(k) || forbidden(v),
    );
  };
  if (forbidden(s)) fail('Резервная копия содержит недопустимые поля.');
  const validDate = (d) =>
    typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(Date.parse(d));
  const validId = (id) => typeof id === 'string' && /^[a-zA-Z0-9:_-]{1,120}$/.test(id);
  const number = (n) => Number.isFinite(n) && n >= 0;
  try {
    dayKey(now, s.zone);
  } catch {
    fail('Неизвестный часовой пояс.');
  }
  if (
    !validDate(s.day) ||
    !Number.isSafeInteger(s.energy) ||
    s.energy < 0 ||
    !Number.isSafeInteger(s.revision) ||
    s.revision < 0
  )
    fail('Повреждены баланс или дата.');
  if (s.habits.length > 500 || s.sessions.length > 100000) fail('Резервная копия слишком большая.');
  const ids = new Set();
  for (const h of s.habits) {
    if (
      !validId(h.id) ||
      ids.has(h.id) ||
      typeof h.name !== 'string' ||
      !h.name.trim() ||
      h.name.length > 80 ||
      !(h.type in TYPES) ||
      ![15, 25, 50].includes(h.goal) ||
      typeof h.archived !== 'boolean'
    )
      fail('Повреждены данные привычки.');
    ids.add(h.id);
    if (
      !Array.isArray(h.goalHistory) ||
      !h.goalHistory.length ||
      !h.goalHistory.every((g) => validDate(g.date) && [15, 25, 50].includes(g.goal))
    )
      fail('Повреждена история целей.');
    if (
      !h.reminder ||
      typeof h.reminder.enabled !== 'boolean' ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(h.reminder.time) ||
      !Array.isArray(h.reminder.days) ||
      !h.reminder.days.length ||
      !h.reminder.days.every((n) => Number.isInteger(n) && n >= 1 && n <= 7)
    )
      fail('Повреждены напоминания.');
  }
  const entryIds = new Set();
  for (const e of s.sessions) {
    if (
      !validId(e.id) ||
      entryIds.has(e.id) ||
      !validId(e.rootId) ||
      !ids.has(e.habit) ||
      !validDate(e.date) ||
      !number(e.seconds) ||
      e.seconds > 7200 ||
      !Number.isInteger(e.minutes) ||
      e.minutes !== Math.floor(e.seconds / 60) ||
      typeof e.name !== 'string' ||
      e.name.length > 80 ||
      !(e.type in TYPES) ||
      typeof e.time !== 'string' ||
      ![15, 25, 50].includes(e.goal)
    )
      fail('Повреждена история сессий.');
    entryIds.add(e.id);
  }
  // Retiring a catalog item is an idempotent data migration, including imports.
  if (Array.isArray(s.owned) && s.owned.includes('chair') && s.claims && Array.isArray(s.bonuses)) {
    const key = 'retired-item:chair';
    if (!s.claims[key]) {
      s.energy += 650;
      s.claims[key] = new Date(now).toISOString();
      s.bonuses.push({ key, energy: 650, label: 'Возврат за кресло', at: s.claims[key] });
    }
    s.owned = s.owned.filter((id) => id !== 'chair');
  }
  if (Array.isArray(s.installed)) s.installed = s.installed.filter((id) => id !== 'chair');
  for (const key of ['owned', 'installed'])
    if (
      !Array.isArray(s[key]) ||
      s[key].some((id) => !ITEMS.some((i) => i.id === id)) ||
      new Set(s[key]).size !== s[key].length
    )
      fail('Повреждена коллекция.');
  if (s.installed.some((id) => !s.owned.includes(id))) fail('Повреждены установленные предметы.');
  for (const key of ['sound', 'reduced', 'haptics', 'onboarded'])
    if (typeof s[key] !== 'boolean') fail('Повреждены настройки.');
  for (const key of ['claims', 'achievements'])
    if (
      !s[key] ||
      Array.isArray(s[key]) ||
      typeof s[key] !== 'object' ||
      Object.entries(s[key]).some(
        ([k, v]) => k.length > 200 || typeof v !== 'string' || !Number.isFinite(Date.parse(v)),
      )
    )
      fail('Повреждены награды.');
  if (
    !Array.isArray(s.bonuses) ||
    s.bonuses.some(
      (b) =>
        typeof b.key !== 'string' ||
        typeof b.label !== 'string' ||
        !Number.isSafeInteger(b.energy) ||
        b.energy < 0,
    )
  )
    fail('Повреждён журнал наград.');
  if (s.session) {
    const a = s.session;
    if (
      !validId(a.id) ||
      !ids.has(a.habit) ||
      !Number.isInteger(a.minutes) ||
      a.minutes < 5 ||
      a.minutes > 120 ||
      typeof a.paused !== 'boolean' ||
      !number(a.remaining) ||
      a.remaining > a.minutes * 60 ||
      !number(a.deadline) ||
      !number(a.startedAt) ||
      !number(a.segmentStart) ||
      !Array.isArray(a.segments) ||
      a.segments.some((p) => !number(p.start) || !number(p.end) || p.end < p.start)
    )
      fail('Повреждены данные таймера.');
    if (a.paused && (!number(a.pausedMs) || a.pausedMs > a.minutes * 60000))
      fail('Повреждены данные паузы.');
  }
  if (!Number.isInteger(s.duration) || s.duration < 5 || s.duration > 120)
    fail('Повреждена длительность.');
  if (!Number.isSafeInteger(s.energy)) fail('Повреждён баланс.');
  return refresh(s, now);
}
export function parseBackup(text, now = Date.now()) {
  if (text.length > 20 * 1024 * 1024) fail('Размер копии превышает 20 МБ.');
  let value;
  try {
    value = JSON.parse(text);
  } catch {
    fail('Не удалось прочитать JSON-файл.');
  }
  const s = validateState(value?.app === 'Orbit' ? value.state : value, now);
  s.session = null;
  s.result = null;
  return s;
}
export const exportBackup = (state) =>
  JSON.stringify({ app: 'Orbit', exportedAt: new Date().toISOString(), state }, null, 2);
