import { createScreenContext } from '../components/context.js';
export function renderWelcome(state) {
  const { button } = createScreenContext(state);
  return (
    '<section class="orb-page orb-welcome"><h2>Твоя первая<br>орбита</h2><div><p class="orb-note">Выбери привычку. Она получит свою планету, а время в фокусе даст энергию для каюты.</p>' +
    '<div class="orb-sheet-actions">' +
    button('Создать орбиту', 'create-habit', { glyph: 'plus' }) +
    button('В каюту', 'go', { className: 'orb-secondary', options: ' data-to="room"' }) +
    '</div></div></section>'
  );
}
