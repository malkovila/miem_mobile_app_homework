import { createScreenContext } from '../components/context.js';
import { ACHIEVEMENTS } from '../../domain/model/catalog.js';
export function renderAtlas(state) {
  const { icon, progressBar, fmtShort, metrics, weekKey, offsetDay } = createScreenContext(state);
  const m = metrics(state),
    monday = weekKey(state.day);
  const weekly = Math.floor(
    state.sessions
      .filter((s) => s.date >= monday && s.date <= offsetDay(monday, 6))
      .reduce((n, s) => n + s.seconds, 0) / 60,
  );
  return (
    '<section class="orb-page orb-star-surface"><h2 class="orb-page-title">Твои открытия</h2><p class="orb-note">Маленькие шаги оставляют след в космосе.</p>' +
    '<section class="orb-section orb-card orb-achievement"><h3>Недельная экспедиция</h3><p>150 минут для себя с понедельника по воскресенье · +60 энергии</p>' +
    progressBar('Недельная экспедиция', (weekly / 150) * 100) +
    '<small>' +
    Math.min(weekly, 150) +
    ' / 150 мин' +
    (state.claims['expedition:' + monday] ? ' · награда получена' : '') +
    '</small></section>' +
    '<section class="orb-section">' +
    ACHIEVEMENTS.map((a) => {
      const unlocked = !!state.achievements[a.id],
        value = Math.min(a.target, Math.floor(m[a.metric]));
      return (
        '<article class="orb-card orb-achievement ' +
        (unlocked ? '' : 'is-locked') +
        '"><span class="orb-entry-icon">' +
        icon(unlocked ? 'check' : a.glyph) +
        '</span><h3>' +
        a.name +
        '</h3><p>' +
        a.description +
        '</p>' +
        progressBar(a.name, (value / a.target) * 100) +
        '<small>' +
        value +
        ' / ' +
        a.target +
        ' · +' +
        a.energy +
        ' энергии' +
        (a.item ? ' · артефакт для каюты' : '') +
        '</small>' +
        (unlocked
          ? '<p>Открыто ' + fmtShort.format(new Date(state.achievements[a.id])) + '</p>'
          : '') +
        '</article>'
      );
    }).join('') +
    '</section></section>'
  );
}
