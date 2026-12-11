import { renderRoom } from './room.js';
import { renderOrbits } from './orbits.js';
import { renderTimer } from './timer.js';
import { renderFocus } from './focus.js';
import { renderHabit } from './habit.js';
import { renderResult } from './result.js';
import { renderShop } from './shop.js';
import { renderHistory } from './history.js';
import { renderSettings } from './settings.js';
import { renderWelcome } from './welcome.js';
import { renderEmpty } from './empty.js';
import { renderAtlas } from './atlas.js';
import { renderArchive } from './archive.js';
export const screens = {
  room: renderRoom,
  orbits: renderOrbits,
  timer: renderTimer,
  focus: renderFocus,
  habit: renderHabit,
  result: renderResult,
  shop: renderShop,
  history: renderHistory,
  settings: renderSettings,
  welcome: renderWelcome,
  empty: renderEmpty,
  atlas: renderAtlas,
  archive: renderArchive,
};
