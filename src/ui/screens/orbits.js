import { createScreenContext } from '../components/context.js';
import { STAGES as stages } from '../../domain/model/catalog.js';
export function renderOrbits(state) {
  const {
    types,
    esc,
    icon,
    active,
    stage,
    progress,
    done,
    attr,
    button,
    planet,
    progressBar,
    actionRow,
    habits,
  } = createScreenContext(state);
  const reached = habits().filter(done).length;
  const cards = habits()
    .map(
      (habit) =>
        '<button type="button" class="orb-card orb-rule ' +
        (active()?.id === habit.id ? 'is-selected' : '') +
        '" data-action="open-habit"' +
        attr('data-id', habit.id) +
        '>' +
        '<span class="orb-rule-top"><span>' +
        (done(habit) ? 'Цель выполнена' : habit.goal + ' мин в день') +
        '</span>' +
        icon(done(habit) ? 'check' : 'up') +
        '</span>' +
        '<span class="orb-rule-art">' +
        planet(habit) +
        '</span>' +
        '<span class="orb-rule-foot"><b>' +
        esc(habit.name) +
        '</b><small>' +
        types[habit.type].name +
        ' · ' +
        stages[stage(habit)] +
        '</small>' +
        progressBar('Дневная цель', progress(habit)) +
        '</span></button>',
    )
    .join('');
  return (
    '<section class="orb-page orb-star-surface">' +
    '<div class="orb-card orb-summary"><div><p>Сегодня</p><strong>' +
    reached +
    ' из ' +
    habits().length +
    ' целей</strong></div>' +
    '<div class="orb-avatars" aria-hidden="true">' +
    habits().slice(0, 4).map(planet).join('') +
    '</div></div>' +
    '<section class="orb-section"><div class="orb-section-line"><h2 class="orb-section-title">Привычки</h2>' +
    button('', 'scroll-cards', {
      className: 'orb-icon-btn orb-carousel-next',
      glyph: 'next',
      label: 'Следующие карточки',
    }) +
    '</div>' +
    '<div class="orb-carousel" aria-label="Карточки привычек">' +
    '<button type="button" class="orb-card orb-rule orb-new" data-action="create-habit"><span class="orb-icon-btn orb-add">' +
    icon('plus') +
    '</span><b>Новая орбита</b></button>' +
    cards +
    '</div></section>' +
    '<section class="orb-section"><h2 class="orb-section-title">Активность</h2>' +
    actionRow('go', 'chart', 'История сессий', 'Неделя и месяц', ' data-to="history"') +
    '</section></section>'
  );
}
