import { TYPES } from './catalog.js';
import { uid, fail } from '../../core/primitives.js';
import { dayKey, offsetDay } from './time.js';
import { visibleHabits, refresh } from './selectors.js';
export function createHabit(state, data, now = Date.now()) {
  const name = String(data.name || '').trim();
  if (!name || name.length > 80) fail('Название должно содержать от 1 до 80 символов.');
  if (!(data.type in TYPES) || ![15, 25, 50].includes(data.goal))
    fail('Выбери планету и дневную цель.');
  if (visibleHabits(state).length >= 50) fail('Можно создать до 50 активных привычек.');
  const date = dayKey(now, state.zone);
  const h = {
    id: uid(),
    name,
    type: data.type,
    goal: data.goal,
    goalHistory: [{ date, goal: data.goal }],
    today: 0,
    total: 0,
    archived: false,
    createdAt: new Date(now).toISOString(),
    reminder: { enabled: false, time: '19:00', days: [1, 2, 3, 4, 5, 6, 7] },
  };
  state.habits.push(h);
  state.selected = h.id;
  state.onboarded = true;
  return h;
}
export function editHabit(state, id, data, now = Date.now()) {
  const h = state.habits.find((h) => h.id === id);
  if (!h) fail('Привычка не найдена.');
  const name = String(data.name || '').trim();
  if (!name || name.length > 80 || !(data.type in TYPES) || ![15, 25, 50].includes(data.goal))
    fail('Проверь название, цель и планету.');
  h.name = name;
  h.type = data.type;
  const date = dayKey(now, state.zone);
  // Once a day has activity, its target remains fixed; changes start tomorrow.
  const effective = state.sessions.some((s) => s.habit === id && s.date === date)
    ? offsetDay(date, 1)
    : date;
  h.goalHistory = h.goalHistory.filter((g) => g.date !== effective);
  h.goalHistory.push({ date: effective, goal: data.goal });
  h.goalHistory.sort((a, b) => a.date.localeCompare(b.date));
  refresh(state, now);
  return effective;
}
export function archiveHabit(state, id, archived = true, now = Date.now()) {
  if (state.session?.habit === id) fail('Сначала заверши текущую сессию.');
  const h = state.habits.find((h) => h.id === id);
  if (!h) fail('Привычка не найдена.');
  if (!archived && visibleHabits(state).length >= 50)
    fail('Можно создать до 50 активных привычек.');
  h.archived = archived;
  refresh(state, now);
}
