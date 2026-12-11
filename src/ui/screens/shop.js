import { createScreenContext } from '../components/context.js';
export function renderShop(state) {
  const { items, attr, button, installedMarkup } = createScreenContext(state);
  const categories = [
    ['all', 'Всё'],
    ['light', 'Свет'],
    ['objects', 'Детали'],
  ];
  const list = items.filter((item) => state.category === 'all' || item.category === state.category);
  return (
    '<section class="orb-page orb-star-surface"><div class="orb-room-preview">' +
    installedMarkup() +
    '</div>' +
    '<h2 class="orb-section-title orb-section">Обустройство</h2><p class="orb-note">Баланс: ' +
    state.energy +
    ' энергии</p>' +
    '<div class="orb-tabs" aria-label="Категории предметов">' +
    categories
      .map(([id, label]) =>
        button(label, 'category', {
          className: 'orb-tab',
          options: attr('data-id', id) + attr('aria-pressed', state.category === id),
        }),
      )
      .join('') +
    '</div>' +
    '<div class="orb-catalog">' +
    list
      .map(
        (item) =>
          '<button type="button" class="orb-card orb-product" data-action="item"' +
          attr('data-id', item.id) +
          '>' +
          '<span class="orb-item-art" aria-hidden="true"><span class="' +
          item.art +
          '"></span></span><b>' +
          item.name +
          '</b><small>' +
          (state.installed.includes(item.id)
            ? 'В каюте'
            : state.owned.includes(item.id)
              ? 'Куплен'
              : item.unlock
                ? 'За достижение'
                : item.price + ' энергии') +
          '</small></button>',
      )
      .join('') +
    '</div></section>'
  );
}
