import { clone } from '../core/primitives.js';
import { immutable } from '../core/immutable.js';
import { refresh, remaining, dayKey } from '../domain/model/index.js';
import { ROUTES } from './routes.js';

/** Framework-neutral state holder: actions go in, immutable UiState comes out. */
export class OrbitViewModel {
  #useCases;
  #clock;
  #platform;
  #scheduler;
  #timer;
  #listeners = new Set();
  #ui;
  #snapshot;
  #unsubscribe;
  #queue = Promise.resolve();
  #active = true;
  #disposed = false;
  #backTo = 'room';
  #pendingImport;
  #notice = null;
  #noticeId = 0;

  constructor({
    useCases,
    clock,
    platform,
    scheduler = {
      setTimeout: (callback, delay) => globalThis.setTimeout(callback, delay),
      clearTimeout: (handle) => globalThis.clearTimeout(handle),
    },
  }) {
    this.#useCases = useCases;
    this.#clock = clock;
    this.#platform = platform;
    this.#scheduler = scheduler;
    this.#ui = { ...useCases.presentation() };
    this.#unsubscribe = useCases.subscribe(() => this.#emit());
    this.#emit();
  }
  get state() {
    return this.#snapshot;
  }
  subscribe(observer) {
    this.#listeners.add(observer);
    return () => this.#listeners.delete(observer);
  }
  navigate(to) {
    return this.#run(() => this.#go(to));
  }
  selectHabit(id, open = false) {
    return this.#run(async () => {
      await this.#useCases.selectHabit(id);
      if (open) await this.#go('habit');
    });
  }
  saveHabit(input) {
    return this.#run(async () => {
      if (input.id) await this.#useCases.editHabit(input.id, input);
      else {
        await this.#useCases.createHabit(input);
        await this.#go('habit');
      }
    });
  }
  setDuration(value) {
    return this.#run(() => this.#useCases.setDuration(value));
  }
  setSetting(key, value) {
    return this.#run(() => this.#useCases.setSetting(key, value));
  }
  toggleSound() {
    return this.setSetting('sound', !this.state.sound);
  }
  setFilter(key, value) {
    return this.#run(async () => {
      if (
        (key === 'week' && !['week', 'month'].includes(value)) ||
        (key === 'category' && !['all', 'light', 'objects'].includes(value)) ||
        !['week', 'category'].includes(key)
      )
        throw new Error('Неизвестный фильтр.');
      await this.#saveUi({ ...this.#ui, [key]: value });
    });
  }
  start() {
    return this.#run(async () => {
      if (this.#useCases.state().session) return;
      await this.#useCases.startSession();
      await this.#go('focus');
      if (this.#platform.capabilities.notifications) {
        try {
          await this.#platform.notifications.requestPermission();
        } catch (error) {
          this.reportError(error);
        }
      }
      await this.#syncNotifications();
    });
  }
  pause() {
    return this.#run(async () => {
      await this.#useCases.pauseSession();
      await this.#syncNotifications();
    });
  }
  finish(mode = 'partial') {
    return this.#run(() => this.#finish(mode));
  }
  changeItem(action, id) {
    return this.#run(() => this.#useCases.changeItem(action, id));
  }
  archiveHabit(id, archived = true) {
    return this.#run(async () => {
      await this.#useCases.archiveHabit(id, archived);
      await this.#go(this.state.habits.some((h) => !h.archived) ? 'orbits' : 'empty');
      await this.#syncNotifications(true);
    });
  }
  saveReminder(id, reminder) {
    return this.#run(async () => {
      if (
        reminder.enabled &&
        (!this.#platform.capabilities.notifications ||
          !(await this.#platform.notifications.requestPermission()))
      ) {
        throw new Error(
          this.#platform.capabilities.notifications
            ? 'Разреши уведомления в настройках устройства.'
            : 'Напоминания доступны в мобильном приложении.',
        );
      }
      await this.#useCases.saveReminder(id, reminder);
      await this.#syncNotifications(true);
    });
  }
  exportBackup() {
    return this.#platform.backup.share(this.#useCases.exportBackup());
  }
  previewBackup(text) {
    if (this.state.session) throw new Error('Сначала заверши текущую сессию.');
    this.#pendingImport = this.#useCases.previewBackup(text);
    return immutable({
      habits: this.#pendingImport.habits.length,
      sessions: this.#pendingImport.sessions.length,
    });
  }
  importBackup() {
    return this.#run(async () => {
      if (!this.#pendingImport) throw new Error('Сначала выбери резервную копию.');
      await this.#useCases.importBackup(this.#pendingImport);
      this.#pendingImport = null;
      await this.#go(this.state.onboarded ? 'room' : 'welcome');
      await this.#syncNotifications(true);
    });
  }
  back() {
    return this.#run(async () => {
      if (this.#ui.screen === 'focus') return this.#go('room');
      if (['room', 'orbits', 'timer', 'empty'].includes(this.#ui.screen)) {
        if (this.#ui.screen === 'room') return this.#platform.lifecycle.minimize();
        return this.#go('room');
      }
      return this.#go(this.#backTo);
    });
  }
  routeNotification(extra) {
    return this.#run(async () => {
      if (extra.habit && this.state.habits.some((h) => h.id === extra.habit && !h.archived))
        await this.#useCases.selectHabit(extra.habit);
      await this.#reconcile();
      if (this.#ui.screen !== 'result') await this.#go('timer');
    });
  }
  async setActive(active) {
    this.#active = active;
    this.#emit();
    if (active) await this.reconcile();
  }
  reconcile() {
    return this.#run(() => this.#reconcile());
  }
  dispose() {
    this.#disposed = true;
    this.#scheduler.clearTimeout(this.#timer);
    this.#unsubscribe();
    this.#listeners.clear();
    this.#platform.audio.dispose();
  }
  reportError(error) {
    this.#notice = {
      id: ++this.#noticeId,
      message: error.message || 'Не удалось выполнить действие.',
    };
    this.#emit('notice');
  }
  #run(action) {
    const task = this.#queue.then(async () => {
      if (this.#disposed) return;
      return action();
    });
    this.#queue = task.catch(() => {});
    return task;
  }
  async #finish(mode) {
    if (!this.#useCases.state().session) return;
    const result = await this.#useCases.finishSession(mode);
    await this.#go(result ? 'result' : 'timer');
    await this.#syncNotifications();
    if (result) {
      try {
        await this.#platform.haptics.success(this.state.haptics);
      } catch (error) {
        this.reportError(error);
      }
    }
    return result;
  }
  async #reconcile() {
    await this.#useCases.settled();
    const session = this.#useCases.state().session;
    if (session && !session.paused && remaining(session, this.#clock.now()) === 0)
      await this.#finish('natural');
    this.#emit();
    await this.#syncNotifications(true);
  }
  async #syncNotifications(reminders = false) {
    try {
      const data = this.#useCases.state();
      await this.#platform.notifications.syncTimer(data.session, data.session?.name);
      if (reminders) await this.#platform.notifications.syncReminders(data);
    } catch (error) {
      this.reportError(error);
    }
  }
  async #go(to) {
    if (!ROUTES.includes(to)) return;
    const data = this.#useCases.state();
    if (to === 'timer' && data.session) to = 'focus';
    if (to === 'focus' && !data.session) to = 'timer';
    if (to === 'result' && !data.result) to = 'room';
    if (['habit', 'shop', 'history', 'settings', 'atlas', 'archive'].includes(to)) {
      this.#backTo = ['atlas', 'archive'].includes(to)
        ? 'settings'
        : (to === 'habit' && this.#ui.screen === 'orbits') ||
            (to === 'history' && this.#ui.screen === 'orbits')
          ? 'orbits'
          : 'room';
    }
    await this.#saveUi({ ...this.#ui, screen: to });
  }
  async #saveUi(next) {
    await this.#useCases.savePresentation(next);
    this.#ui = { ...next };
    this.#emit();
  }
  #emit(kind = 'data') {
    if (this.#disposed) return;
    const state = refresh(clone(this.#useCases.state()), this.#clock.now());
    let screen = this.#ui.screen;
    if (screen === 'focus' && !state.session) screen = 'timer';
    if (screen === 'result' && !state.result) screen = 'room';
    this.#snapshot = immutable({
      ...state,
      ...this.#ui,
      screen,
      backTo: this.#backTo,
      notice: this.#notice,
      session: state.session
        ? { ...state.session, remaining: remaining(state.session, this.#clock.now()) }
        : null,
      capabilities: this.#platform.capabilities,
      active: this.#active,
    });
    for (const observer of this.#listeners) {
      try {
        observer(this.#snapshot, { kind });
      } catch (error) {
        console.error('UI observer failed', error);
      }
    }
    try {
      this.#platform.audio.sync(this.#snapshot, this.#active);
    } catch (error) {
      console.warn('Station audio unavailable', error);
    }
    this.#scheduler.clearTimeout(this.#timer);
    if (this.#active) {
      const session = state.session;
      const delay =
        session && !session.paused
          ? Math.max(50, Math.min(1000, session.deadline - this.#clock.now()))
          : 30000;
      this.#timer = this.#scheduler.setTimeout(() => {
        if (session && !session.paused && remaining(session, this.#clock.now()) === 0)
          this.reconcile().catch((error) => this.reportError(error));
        else this.#emit(dayKey(this.#clock.now(), state.zone) !== state.day ? 'data' : 'tick');
      }, delay);
    }
  }
}
