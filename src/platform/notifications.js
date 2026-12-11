import { LocalNotifications } from '@capacitor/local-notifications';
export function createNotificationGateway({ native, clock }) {
  const TIMER_ID = 100;
  let lastScheduled = '';
  let timerQueue = Promise.resolve();
  async function permission() {
    if (!native) return false;
    const { display } = await LocalNotifications.requestPermissions();
    return display === 'granted';
  }
  function syncTimer(session, title) {
    const task = timerQueue.catch(() => {}).then(() => scheduleTimer(session, title));
    timerQueue = task;
    return task;
  }
  async function scheduleTimer(session, title) {
    if (!native) return;
    const key = session && !session.paused ? `${session.id}:${session.deadline}` : '';
    if (key === lastScheduled) return;
    await LocalNotifications.cancel({ notifications: [{ id: TIMER_ID }] });
    lastScheduled = '';
    if (!key || session.deadline <= clock.now()) return;
    const { display } = await LocalNotifications.checkPermissions();
    if (display !== 'granted') return;
    await LocalNotifications.schedule({
      notifications: [
        {
          id: TIMER_ID,
          title: 'Это время — твоё.',
          body: `${title || 'Сессия'} завершена. Твоя планета стала ближе.`,
          schedule: { at: new Date(session.deadline), allowWhileIdle: true },
          extra: { route: 'timer' },
        },
      ],
    });
    lastScheduled = key;
  }
  async function syncReminders(state) {
    if (!native) return;
    const pending = await LocalNotifications.getPending();
    const old = pending.notifications.filter((n) => n.id !== TIMER_ID).map((n) => ({ id: n.id }));
    if (old.length) await LocalNotifications.cancel({ notifications: old });
    const { display } = await LocalNotifications.checkPermissions();
    if (display !== 'granted') return;
    const notifications = [];
    let id = 1000;
    for (const h of state.habits.filter((h) => !h.archived && h.reminder.enabled)) {
      const [hour, minute] = h.reminder.time.split(':').map(Number);
      if (h.reminder.days.length === 7) {
        notifications.push({
          id: id++,
          title: 'Время на своей орбите',
          body: h.name,
          isExactNotification: false,
          schedule: { on: { hour, minute }, repeats: true },
          extra: { habit: h.id },
        });
        continue;
      }
      for (const day of h.reminder.days)
        notifications.push({
          id: id++,
          title: 'Время на своей орбите',
          body: h.name,
          isExactNotification: false,
          schedule: { on: { weekday: day === 7 ? 1 : day + 1, hour, minute }, repeats: true },
          extra: { habit: h.id },
        });
    }
    if (notifications.length) await LocalNotifications.schedule({ notifications });
  }
  return {
    requestPermission: permission,
    syncTimer,
    syncReminders,
    async subscribeAction(handler) {
      if (!native) return () => {};
      const handle = await LocalNotifications.addListener(
        'localNotificationActionPerformed',
        ({ notification }) => handler(notification.extra || {}),
      );
      return () => handle.remove();
    },
  };
}
