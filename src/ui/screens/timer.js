import { createScreenContext } from '../components/context.js';
import { renderEmpty } from './empty.js';
export function renderTimer(state) {
  const { esc, icon, active, button, planet, clock } = createScreenContext(state);
  const habit = active();
  if (!habit) return renderEmpty(state);
  const presets = [
    { minutes: 15, type: 'rock', label: 'Короткая сессия' },
    { minutes: 50, type: 'ice', label: 'Глубокий фокус' },
  ];
  return (
    '<section class="orb-page orb-timer-page">' +
    clock(state.duration * 60, false) +
    '<div class="orb-stepper">' +
    button('', 'adjust', {
      className: 'orb-round',
      glyph: 'minus',
      options: ' data-delta="-5"',
      label: 'Уменьшить на 5 минут',
      disabled: state.duration <= 5,
    }) +
    button(state.duration + ' мин', 'duration-picker', {
      className: 'orb-duration',
      label: 'Длительность ' + state.duration + ' минут. Изменить',
    }) +
    button('', 'adjust', {
      className: 'orb-round',
      glyph: 'plus',
      options: ' data-delta="5"',
      label: 'Добавить 5 минут',
      disabled: state.duration >= 120,
    }) +
    '</div>' +
    button('Начать фокус', 'start', { glyph: 'play' }) +
    '<button type="button" class="orb-timer-pick" data-action="choose-habit" aria-label="Выбрать привычку">' +
    icon('orbit') +
    '<span>' +
    esc(habit.name) +
    '</span>' +
    icon('next') +
    '</button>' +
    '<section class="orb-section"><h2 class="orb-section-title">Быстрый выбор</h2><div class="orb-shortcuts">' +
    presets
      .map(
        ({ minutes, type, label }) =>
          '<button type="button" class="orb-card orb-preset" data-action="preset" data-value="' +
          minutes +
          '">' +
          planet({ type, total: type === 'ice' ? 175 : 25 }) +
          '<small>' +
          minutes +
          ' мин</small><b>' +
          label +
          '</b></button>',
      )
      .join('') +
    '</div></section></section>'
  );
}
