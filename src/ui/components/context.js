import { TYPES as types, ITEMS as items } from '../../domain/model/catalog.js';
import { stageFor, visibleHabits, metrics, weekKey, offsetDay } from '../../domain/model/index.js';
import { digits, clock } from './clock.js';
const utc = (key) => new Date(key + 'T12:00:00Z');
const fmtMonth = new Intl.DateTimeFormat('ru', { timeZone: 'UTC', month: 'long' }),
  fmtShort = new Intl.DateTimeFormat('ru', { timeZone: 'UTC', day: 'numeric', month: 'short' });
const paths = {
  star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9z"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
  upload: '<path d="M12 16V4m-5 5 5-5 5 5M4 16v5h16v-5"/>',
  orbit:
    '<circle cx="12" cy="12" r="3"/><ellipse cx="12" cy="12" rx="10" ry="5" transform="rotate(-32 12 12)"/>',
  home: '<path d="m3 10 9-7 9 7v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 21v-6h6v6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  user: '<circle cx="12" cy="8" r="3.2"/><path d="M5.5 20v-1.2a6.5 5 0 0 1 13 0V20"/>',
  bolt: '<path d="m13 2-8 12h6l-1 8 9-12h-6l1-8z"/>',
  play: '<path d="m8 5 12 7-12 7z" fill="currentColor" stroke="none"/>',
  pause: '<path d="M9 5v14m6-14v14" stroke-width="2.4"/>',
  stop: '<rect x="7" y="7" width="10" height="10" rx="1"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  next: '<path d="m9 6 6 6-6 6"/>',
  back: '<path d="M20 12H4m7-7-7 7 7 7"/>',
  up: '<path d="M7 17 17 7M7 7h10v10"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  volume: '<path d="M3 9v6h4l5 4V5L7 9H3zm13 0a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12"/>',
  mute: '<path d="M3 9v6h4l5 4V5L7 9H3zm13 0 5 6m0-6-5 6"/>',
  chart: '<path d="M3 20h18M6 16v-4m6 4V8m6 8V4"/>',
  chair: '<path d="M5 13V8a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v5M4 13h3v4h10v-4h3v6H4zm2 6v2m12-2v2"/>',
  edit: '<path d="m4 16 12-12 4 4L8 20H4zm10-10 4 4"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>',
};
const esc = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const icon = (key) =>
  '<svg class="orb-icon" viewBox="0 0 24 24" aria-hidden="true">' + paths[key] + '</svg>';
const stage = (habit) => stageFor(habit.total);
const progress = (habit) => Math.min(100, Math.round((habit.today / habit.goal) * 100));
const energyFor = (minutes) => minutes * 2;
const done = (habit) => habit.today >= habit.goal;
const sumMinutes = (entries) =>
  Math.floor(entries.reduce((sum, entry) => sum + entry.seconds, 0) / 60);
const timeText = (minutes) =>
  minutes < 60
    ? minutes + ' мин'
    : Math.floor(minutes / 60) + ' ч ' + (minutes % 60 ? (minutes % 60) + ' мин' : '');
const attr = (name, value) => ' ' + name + '="' + esc(value) + '"';
const button = (
  text,
  action,
  { className = 'orb-btn', glyph = '', options = '', label = '', disabled = false } = {},
) =>
  '<button type="button" class="' +
  className +
  '" data-action="' +
  action +
  '"' +
  options +
  (label ? attr('aria-label', label) : '') +
  (disabled ? ' disabled' : '') +
  '>' +
  (glyph ? icon(glyph) : '') +
  (text ? '<span>' + text + '</span>' : '') +
  '</button>';
function planet(habit) {
  const phase = stage(habit);
  return (
    '<span class="orb-planet ' +
    (phase ? 'has-air' : '') +
    '" style="--hue:' +
    types[habit.type].hue +
    'deg" aria-hidden="true">' +
    (phase >= 2 ? '<span class="orb-planet-ring"></span>' : '') +
    '<span class="orb-planet-body"></span>' +
    (phase >= 2 ? '<span class="orb-planet-ring front"></span>' : '') +
    (phase >= 3 ? '<span class="orb-planet-moon"></span>' : '') +
    '</span>'
  );
}
function progressBar(label, value) {
  const n = Math.round(Math.max(0, Math.min(100, value)));
  return (
    '<span class="orb-progress" role="progressbar"' +
    attr('aria-label', label) +
    ' aria-valuemin="0" aria-valuemax="100" aria-valuenow="' +
    n +
    '"><span style="width:' +
    n +
    '%"></span></span>'
  );
}
function actionRow(action, glyph, name, description, options = '') {
  return (
    '<button type="button" class="orb-card orb-entry" data-action="' +
    action +
    '"' +
    options +
    '>' +
    '<span class="orb-entry-icon">' +
    icon(glyph) +
    '</span><span><b>' +
    name +
    '</b><small>' +
    description +
    '</small></span>' +
    icon('next') +
    '</button>'
  );
}
export const html = Object.freeze({
  esc,
  icon,
  stage,
  progress,
  energyFor,
  done,
  sumMinutes,
  timeText,
  attr,
  button,
  planet,
  progressBar,
  actionRow,
});
export function createScreenContext(state) {
  const habits = () => visibleHabits(state);
  const active = () => habits().find((habit) => habit.id === state.selected) || habits()[0];
  function installedMarkup() {
    return state.installed
      .map((id) => {
        const item = items.find((entry) => entry.id === id);
        return item
          ? '<div class="orb-installed-object ' +
              item.id +
              '" aria-hidden="true"><div class="' +
              item.art +
              '"></div></div>'
          : '';
      })
      .join('');
  }
  return {
    types,
    items,
    esc,
    icon,
    active,
    stage,
    progress,
    energyFor,
    done,
    sumMinutes,
    timeText,
    attr,
    button,
    planet,
    progressBar,
    installedMarkup,
    actionRow,
    habits,
    session: state.session,
    result: state.result,
    fmtMonth,
    fmtShort,
    utc,
    metrics,
    weekKey,
    offsetDay,
    digits,
    clock,
    native: state.capabilities?.notifications === true,
  };
}
