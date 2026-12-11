import { createScreenContext } from '../components/context.js';
import { STAGES as stages } from '../../domain/model/catalog.js';
import { renderRoom } from './room.js';
export function renderResult(state) {
  const { icon, stage, timeText, button, planet, habits, result } = createScreenContext(state);
  if (!result) return renderRoom(state);
  const habit = habits().find((h) => h.id === result.habit);
  return (
    '<section class="orb-page orb-result orb-star-surface"><span class="orb-icon-btn">' +
    icon('check') +
    '</span>' +
    '<h2>Сессия завершена</h2><p class="orb-note">' +
    timeText(result.minutes) +
    ' в фокусе</p>' +
    '<div class="orb-habit-visual">' +
    planet(habit) +
    '<span class="orb-stage-label">' +
    (result.evolved ? 'Новая стадия · ' : '') +
    stages[stage(habit)] +
    '</span></div>' +
    '<div class="orb-reward">+' +
    (result.energy + result.bonuses.reduce((n, b) => n + b.energy, 0)) +
    '<small>энергии для каюты</small></div>' +
    (result.bonuses.length
      ? button('Награды · ' + result.bonuses.length, 'result-rewards', {
          className: 'orb-text-btn',
          glyph: 'star',
        })
      : '') +
    button('На главную', 'go', { options: ' data-to="room"' }) +
    button('Обустройство каюты', 'go', {
      className: 'orb-text-btn',
      glyph: 'up',
      options: ' data-to="shop"',
    }) +
    '</section>'
  );
}
