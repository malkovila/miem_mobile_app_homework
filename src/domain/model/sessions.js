import { uid, fail } from '../../core/primitives.js';
import { remaining } from './session-clock.js';
import { visibleHabits, habitMinutes, stageFor, refresh, goalFor } from './selectors.js';
import { splitDays, weekKey, offsetDay } from './time.js';
import { reward, unlockAchievements } from './rewards.js';
export function startSession(state, now = Date.now()) {
  if (state.session) fail('Сессия уже идёт.');
  const h = visibleHabits(state).find((h) => h.id === state.selected);
  if (!h) fail('Сначала выбери привычку.');
  if (!Number.isInteger(state.duration) || state.duration < 5 || state.duration > 120)
    fail('Выбери длительность от 5 до 120 минут.');
  state.session = {
    id: uid(),
    habit: h.id,
    name: h.name,
    type: h.type,
    minutes: state.duration,
    startedAt: now,
    segmentStart: now,
    segments: [],
    remaining: state.duration * 60,
    paused: false,
    deadline: now + state.duration * 60000,
  };
  state.result = null;
}
export function pauseSession(state, now = Date.now()) {
  const s = state.session;
  if (!s) return;
  if (s.paused) {
    s.deadline = now + s.pausedMs;
    s.segmentStart = now;
    s.paused = false;
  } else {
    s.remaining = remaining(s, now);
    if (!s.remaining) return finishSession(state, 'natural', now);
    s.pausedMs = Math.max(0, s.deadline - now);
    s.segments.push({ start: s.segmentStart, end: Math.min(now, s.deadline) });
    s.paused = true;
  }
}
export function finishSession(state, mode = 'partial', now = Date.now()) {
  const s = state.session;
  if (!s) return null;
  if (mode === 'natural' && remaining(s, now) > 0) fail('Сессия ещё не завершена.');
  const segments = [...s.segments];
  if (!s.paused) segments.push({ start: s.segmentStart, end: Math.min(now, s.deadline) });
  const buckets = splitDays(segments, state.zone);
  const totalSeconds = Math.min(
    s.minutes * 60,
    Math.floor(buckets.reduce((n, b) => n + b.seconds, 0)),
  );
  const minutes = Math.floor(totalSeconds / 60);
  state.session = null;
  if (minutes < 1) {
    state.result = null;
    return null;
  }
  const habit = state.habits.find((h) => h.id === s.habit);
  const before = stageFor(habitMinutes(state, habit.id));
  if (state.sessions.some((entry) => entry.rootId === s.id)) {
    return null;
  }
  for (const b of buckets) {
    state.sessions.unshift({
      id: `${s.id}:${b.date}`,
      rootId: s.id,
      habit: habit.id,
      name: s.name,
      type: s.type,
      seconds: b.seconds,
      minutes: Math.floor(b.seconds / 60),
      date: b.date,
      time: new Intl.DateTimeFormat('ru', {
        timeZone: state.zone,
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(b.start)),
      startedAt: s.startedAt,
      endedAt: Math.min(now, s.paused ? now : s.deadline),
      goal: goalFor(habit, b.date),
    });
  }
  const energy = minutes * 2;
  state.energy += energy;
  const bonuses = [];
  for (const date of new Set(buckets.map((b) => b.date))) {
    const dayEntries = state.sessions.filter((e) => e.date === date);
    const sameHabit = dayEntries.filter((e) => e.habit === habit.id);
    if (sameHabit.reduce((n, e) => n + e.seconds, 0) >= goalFor(habit, date) * 60) {
      const r = reward(state, `goal:${habit.id}:${date}`, 20, 'Дневная цель', now);
      if (r) bonuses.push(r);
    }
    if (dayEntries.reduce((n, e) => n + e.seconds, 0) >= 25 * 60) {
      const r = reward(
        state,
        `mission:focus:${date}`,
        15,
        'Маленькая орбита · 25 минут за день',
        now,
      );
      if (r) bonuses.push(r);
    }
    const monday = weekKey(date),
      sunday = offsetDay(monday, 6);
    if (
      state.sessions
        .filter((e) => e.date >= monday && e.date <= sunday)
        .reduce((n, e) => n + e.seconds, 0) >=
      150 * 60
    ) {
      const r = reward(state, `expedition:${monday}`, 60, 'Недельная экспедиция · 150 минут', now);
      if (r) bonuses.push(r);
    }
  }
  bonuses.push(...unlockAchievements(state, now));
  refresh(state, now);
  state.result = {
    habit: habit.id,
    sessionId: s.id,
    minutes,
    energy,
    evolved: stageFor(habit.total) > before,
    bonuses,
  };

  return state.result;
}
