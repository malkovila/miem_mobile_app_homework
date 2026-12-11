import { dayKey, localZone } from './time.js';
export const VERSION = 3;
export function freshState(now = Date.now()) {
  return {
    version: VERSION,
    revision: 0,
    zone: localZone(),
    day: dayKey(now),
    onboarded: false,
    energy: 0,
    selected: null,
    habits: [],
    sessions: [],
    session: null,
    result: null,
    owned: [],
    installed: [],
    achievements: {},
    claims: {},
    bonuses: [],
    reduced: false,
    sound: false,
    haptics: true,
    duration: 25,
  };
}
