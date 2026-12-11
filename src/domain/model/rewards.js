import { ITEMS, ACHIEVEMENTS } from './catalog.js';
import { metrics } from './selectors.js';
import { fail } from '../../core/primitives.js';
export function reward(state, key, energy, label, now, item) {
  if (state.claims[key]) return null;
  state.claims[key] = new Date(now).toISOString();
  state.energy += energy;
  if (item && !state.owned.includes(item)) state.owned.push(item);
  const bonus = { key, energy, label, at: new Date(now).toISOString(), ...(item ? { item } : {}) };
  state.bonuses.push(bonus);
  return bonus;
}
export function unlockAchievements(state, now) {
  const m = metrics(state),
    earned = [];
  for (const a of ACHIEVEMENTS) {
    if (state.achievements[a.id] || m[a.metric] < a.target) continue;
    state.achievements[a.id] = new Date(now).toISOString();
    const r = reward(state, `achievement:${a.id}`, a.energy, a.name, now, a.item);
    if (r) earned.push(r);
  }
  return earned;
}
export function changeItem(state, action, id, now = Date.now()) {
  const item = ITEMS.find((i) => i.id === id);
  if (!item) fail('Предмет не найден.');
  if (action === 'buy') {
    if (state.owned.includes(id)) return;
    if (item.unlock) fail('Этот артефакт открывается за достижение.');
    if (state.energy < item.price) fail('Недостаточно энергии.');
    state.energy -= item.price;
    state.owned.push(id);
    unlockAchievements(state, now);
  } else {
    if (!state.owned.includes(id)) fail('Сначала получи этот предмет.');
    if (action === 'install' && !state.installed.includes(id)) state.installed.push(id);
    else if (action === 'uninstall') state.installed = state.installed.filter((i) => i !== id);
  }
}
