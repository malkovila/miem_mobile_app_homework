import { ITEMS, STAGE_MINUTES } from './catalog.js';
import { dayKey } from './time.js';
export const visibleHabits = (state) => state.habits.filter((h) => !h.archived);
export const habitMinutes = (state, id) =>
  state.sessions.filter((s) => s.habit === id).reduce((n, s) => n + s.seconds / 60, 0);
export const stageFor = (minutes) => STAGE_MINUTES.reduce((n, t, i) => (minutes >= t ? i : n), 0);
export function goalFor(habit, date) {
  return [...habit.goalHistory].reverse().find((g) => g.date <= date)?.goal ?? habit.goal;
}
export function refresh(state, now = Date.now()) {
  state.day = dayKey(now, state.zone);
  const totals = new Map(),
    today = new Map();
  for (const entry of state.sessions) {
    totals.set(entry.habit, (totals.get(entry.habit) || 0) + entry.seconds);
    if (entry.date === state.day)
      today.set(entry.habit, (today.get(entry.habit) || 0) + entry.seconds);
  }
  for (const h of state.habits) {
    h.today = Math.floor((today.get(h.id) || 0) / 60);
    h.total = (totals.get(h.id) || 0) / 60;
    h.goal = goalFor(h, state.day);
  }
  if (!visibleHabits(state).some((h) => h.id === state.selected))
    state.selected = visibleHabits(state)[0]?.id ?? null;
  return state;
}
export function metrics(state) {
  const goals = Object.keys(state.claims).filter((k) => k.startsWith('goal:'));
  const days = new Set(goals.map((k) => k.slice(-10)));
  const roots = new Map();
  for (const s of state.sessions) roots.set(s.rootId, (roots.get(s.rootId) || 0) + s.seconds / 60);
  return {
    minutes: Math.floor(state.sessions.reduce((n, s) => n + s.seconds, 0) / 60),
    goals: goals.length,
    goalDays: days.size,
    longest: Math.max(0, ...roots.values()),
    purchases: state.owned.filter((id) => ITEMS.find((i) => i.id === id)?.price).length,
    planetMinutes: Math.max(0, ...state.habits.map((h) => habitMinutes(state, h.id))),
  };
}
