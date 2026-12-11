import { createScreenContext } from '../components/context.js';
import { ACHIEVEMENTS } from '../../domain/model/catalog.js';
export function renderSettings(state) {
  const { timeText, actionRow, metrics } = createScreenContext(state);
  const m = metrics(state),
    rank =
      m.minutes >= 3000
        ? 'Исследователь галактик'
        : m.minutes >= 600
          ? 'Навигатор'
          : m.minutes >= 175
            ? 'Исследователь'
            : 'Путешественник';
  return (
    '<section class="orb-page orb-star-surface"><h2 class="orb-page-title">' +
    rank +
    '</h2><p class="orb-note">' +
    timeText(m.minutes) +
    ' в твоём космосе</p><div class="orb-settings-group">' +
    actionRow(
      'go',
      'star',
      'Звёздный атлас',
      Object.keys(state.achievements).length + ' из ' + ACHIEVEMENTS.length + ' открытий',
      ' data-to="atlas"',
    ) +
    actionRow(
      'go',
      'orbit',
      'Архив орбит',
      'Привычки, которые ждут возвращения',
      ' data-to="archive"',
    ) +
    '<div class="orb-card">' +
    [
      ['reduced', 'Меньше движения', 'Убрать движение планет и переходы'],
      ['sound', 'Звук станции', 'Фоновый шум во время фокуса'],
      ['haptics', 'Отклик', 'Лёгкая вибрация за маленькие победы'],
    ]
      .map(
        ([key, title, desc]) =>
          '<label class="orb-setting"><span><strong>' +
          title +
          '</strong><small>' +
          desc +
          '</small></span><input type="checkbox" data-setting="' +
          key +
          '"' +
          (state[key] ? ' checked' : '') +
          '></label>',
      )
      .join('') +
    '</div>' +
    actionRow(
      'export',
      'download',
      'Сохранить свой космос',
      'Резервная копия на твоём устройстве',
    ) +
    actionRow('import', 'upload', 'Восстановить космос', 'Из резервной копии Orbit') +
    actionRow('about', 'orbit', 'О приложении', 'Orbit · время для себя') +
    '</div></section>'
  );
}
