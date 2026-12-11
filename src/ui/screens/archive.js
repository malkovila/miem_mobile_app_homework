import { createScreenContext } from '../components/context.js';
export function renderArchive(state) {
  const { esc, timeText, attr, actionRow } = createScreenContext(state);
  const archived = state.habits.filter((h) => h.archived);
  return (
    '<section class="orb-page orb-star-surface"><h2 class="orb-page-title">Орбиты ждут тебя</h2><p class="orb-note">Архив сохраняет планеты и всё время, которое ты им уделил.</p><div class="orb-settings-group">' +
    (archived.length
      ? archived
          .map((h) =>
            actionRow(
              'restore-habit',
              'orbit',
              esc(h.name),
              timeText(Math.floor(h.total)) + ' в фокусе',
              attr('data-id', h.id),
            ),
          )
          .join('')
      : '<p class="orb-note">Здесь пока нет привычек.</p>') +
    '</div></section>'
  );
}
