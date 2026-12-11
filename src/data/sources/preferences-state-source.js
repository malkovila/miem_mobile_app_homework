import { Preferences } from '@capacitor/preferences';
export function createPreferencesStateSource() {
  return {
    async get(key) {
      return (await Preferences.get({ key })).value;
    },
    async set(key, value) {
      await Preferences.set({ key, value });
    },
  };
}
