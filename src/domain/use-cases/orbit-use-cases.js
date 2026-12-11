import {
  createHabit,
  editHabit,
  archiveHabit,
  startSession,
  pauseSession,
  finishSession,
  changeItem,
  setDuration,
  parseBackup,
  exportBackup,
} from '../model/index.js';

/** Stateless operations over one atomic repository. No DOM or Capacitor dependencies. */
export function createOrbitUseCases(repository, clock) {
  return Object.freeze({
    state: () => repository.state,
    presentation: () => repository.presentation,
    subscribe: (observer) => repository.subscribe(observer),
    recovered: () => repository.recovered,
    settled: () => repository.queue,
    savePresentation: (patch) => repository.savePresentation(patch),
    createHabit: (input) => repository.transact((s) => createHabit(s, input, clock.now())),
    editHabit: (id, input) => repository.transact((s) => editHabit(s, id, input, clock.now())),
    archiveHabit: (id, archived) =>
      repository.transact((s) => archiveHabit(s, id, archived, clock.now())),
    selectHabit: (id) =>
      repository.transact((s) => {
        if (!s.habits.some((h) => h.id === id && !h.archived))
          throw new Error('Привычка не найдена.');
        s.selected = id;
      }),
    startSession: () => repository.transact((s) => startSession(s, clock.now())),
    pauseSession: () => repository.transact((s) => pauseSession(s, clock.now())),
    finishSession: (mode) => repository.transact((s) => finishSession(s, mode, clock.now())),
    changeItem: (action, id) => repository.transact((s) => changeItem(s, action, id, clock.now())),
    setDuration: (value) => repository.transact((s) => setDuration(s, value)),
    setSetting: (key, value) =>
      repository.transact((s) => {
        if (!['sound', 'reduced', 'haptics'].includes(key) || typeof value !== 'boolean')
          throw new Error('Неизвестная настройка.');
        s[key] = value;
      }),
    saveReminder: (id, reminder) =>
      repository.transact((s) => {
        const habit = s.habits.find((h) => h.id === id);
        if (!habit) throw new Error('Привычка не найдена.');
        if (
          !/^([01]\d|2[0-3]):[0-5]\d$/.test(reminder.time) ||
          !reminder.days.length ||
          !reminder.days.every((n) => Number.isInteger(n) && n >= 1 && n <= 7)
        )
          throw new Error('Выбери время и хотя бы один день.');
        const schedules = s.habits
          .filter((h) => !h.archived)
          .reduce((n, h) => {
            const r = h.id === id ? reminder : h.reminder;
            return n + (r.enabled ? (r.days.length === 7 ? 1 : r.days.length) : 0);
          }, 0);
        if (schedules > 60)
          throw new Error(
            'Доступно до 60 расписаний. Ежедневное напоминание занимает одно расписание.',
          );
        habit.reminder = {
          enabled: !!reminder.enabled,
          time: reminder.time,
          days: [...new Set(reminder.days)],
        };
      }),
    previewBackup: (text) => parseBackup(text, clock.now()),
    exportBackup: () => exportBackup(repository.state),
    importBackup: (candidate) =>
      repository.transact((s) => {
        if (s.session) throw new Error('Сначала заверши текущую сессию.');
        const restored = parseBackup(exportBackup(candidate), clock.now());
        Object.assign(s, restored);
      }),
  });
}
