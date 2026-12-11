import { createScreenContext } from '../components/context.js';
import { STAGES as stages } from '../../domain/model/catalog.js';

function calendar(state, habit) {
  const { fmtMonth, attr } = createScreenContext(state);
  const [year, month] = state.day.split('-').map(Number);
  const first = new Date(Date.UTC(year, month - 1, 1, 12));
  const count = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const marked = new Set(
    state.sessions.filter((entry) => entry.habit === habit.id).map((entry) => entry.date),
  );
  const prefix = state.day.slice(0, 7);
  const start = (first.getUTCDay() + 6) % 7;
  return (
    '<div class="orb-cal" aria-label="Активность за ' +
    fmtMonth.format(first) +
    '">' +
    ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map((day) => '<span>' + day + '</span>').join('') +
    '<span aria-hidden="true"></span>'.repeat(start) +
    Array.from({ length: count }, (_, i) => {
      const date = prefix + '-' + String(i + 1).padStart(2, '0');
      return (
        '<span class="' +
        (marked.has(date) ? 'is-marked ' : '') +
        (date === state.day ? 'is-today' : '') +
        '"' +
        (date === state.day ? ' aria-current="date"' : '') +
        (marked.has(date) ? attr('aria-label', i + 1 + ': была сессия') : '') +
        '>' +
        (i + 1) +
        '</span>'
      );
    }).join('') +
    '</div>'
  );
}
import { renderEmpty } from './empty.js';
export function renderHabit(state) {
  const { types, esc, active, stage, progress, button, planet, progressBar, session } =
    createScreenContext(state);
  const habit = active();
  if (!habit) return renderEmpty(state);
  const phase = stage(habit);
  const next = [75, 175, 350][phase];
  return (
    '<section class="orb-page orb-star-surface">' +
    '<div class="orb-habit-head"><div><p class="orb-note">' +
    types[habit.type].name +
    '</p><h2 class="orb-page-title">' +
    esc(habit.name) +
    '</h2></div>' +
    button('', 'edit-habit', {
      className: 'orb-icon-btn',
      label: 'Редактировать привычку',
      glyph: 'edit',
    }) +
    '</div>' +
    '<div class="orb-habit-visual"><span class="orb-orbit-ellipse"></span>' +
    planet(habit) +
    '<span class="orb-stage-label">' +
    stages[phase] +
    '</span></div>' +
    '<div class="orb-card orb-goal-card"><div class="orb-goal-head"><span>Дневная цель</span><strong>' +
    habit.today +
    ' <small>/ ' +
    habit.goal +
    ' мин</small></strong></div>' +
    progressBar('Дневная цель', progress(habit)) +
    '<p class="orb-note">' +
    (next
      ? 'До стадии «' +
        stages[phase + 1] +
        '» — ' +
        Math.max(0, Math.ceil(next - habit.total)) +
        ' мин'
      : 'Открыты все стадии планеты') +
    '</p></div>' +
    button(session ? 'К сессии' : 'Перейти к таймеру', 'go', {
      glyph: 'play',
      options: ' data-to="timer"',
    }) +
    '<section class="orb-section orb-card orb-goal-card"><h2 class="orb-section-title">Календарь</h2>' +
    calendar(state, habit) +
    '</section></section>'
  );
}
