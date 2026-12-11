export function createBrowserStateSource({
  storage = localStorage,
  locks = navigator.locks,
  events = window,
} = {}) {
  return {
    async get(key) {
      return storage.getItem(key);
    },
    async set(key, value) {
      storage.setItem(key, value);
    },
    async lock(fn) {
      return locks ? locks.request('orbit-state-write', fn) : fn();
    },
    watch(changed) {
      const handler = (event) => {
        if (event.key === 'orbit-state-v3') changed();
      };
      events.addEventListener('storage', handler);
      return () => events.removeEventListener('storage', handler);
    },
  };
}
