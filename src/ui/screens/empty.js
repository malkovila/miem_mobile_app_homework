import { createScreenContext } from '../components/context.js';
export function renderEmpty(state) {
  const { button, planet } = createScreenContext(state);
  return (
    '<section class="orb-page orb-empty orb-star-surface"><div class="orb-habit-visual">' +
    planet({ type: 'rock', total: 0 }) +
    '</div>' +
    '<h2 class="orb-page-title">Первая орбита</h2><p class="orb-note">Добавь привычку, чтобы запустить таймер.</p>' +
    button('Добавить привычку', 'create-habit', { glyph: 'plus' }) +
    '</section>'
  );
}
