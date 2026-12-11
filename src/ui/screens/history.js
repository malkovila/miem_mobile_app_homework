import { createScreenContext } from '../components/context.js';
export function renderHistory(state) {
  const { types, esc, sumMinutes, timeText, attr, button, planet, fmtShort, utc, offsetDay } =
    createScreenContext(state);
  const monthly = state.week === 'month',
    today = state.day;
  const start = monthly ? today.slice(0, 7) + '-01' : offsetDay(today, -6);
  const entries = state.sessions.filter((entry) => entry.date >= start && entry.date <= today);
  const count = monthly
    ? Math.ceil(
        new Date(
          Date.UTC(utc(start).getUTCFullYear(), utc(start).getUTCMonth() + 1, 0),
        ).getUTCDate() / 7,
      )
    : 7;
  const chart = Array.from({ length: count }, (_, i) => {
    const from = offsetDay(start, i * (monthly ? 7 : 1)),
      to = offsetDay(from, monthly ? 6 : 0);
    const label = monthly ? String(1 + i * 7) : fmtShort.format(utc(from)).split(' ')[0];
    return {
      label,
      minutes: sumMinutes(entries.filter((entry) => entry.date >= from && entry.date <= to)),
    };
  });
  const max = Math.max(15, ...chart.map((bar) => bar.minutes));
  return (
    '<section class="orb-page orb-star-surface"><div class="orb-tabs" aria-label="Период">' +
    [
      ['week', 'Последние 7 дней'],
      ['month', 'Этот месяц'],
    ]
      .map(([id, label]) =>
        button(label, 'period', {
          className: 'orb-tab',
          options: attr('data-id', id) + attr('aria-pressed', state.week === id),
        }),
      )
      .join('') +
    '</div><h2 class="orb-history-total">' +
    timeText(sumMinutes(entries)) +
    '</h2><p class="orb-note">В фокусе · сессий ' +
    entries.length +
    '</p>' +
    '<div class="orb-card orb-chart" role="img"' +
    attr(
      'aria-label',
      chart.map(({ label, minutes }) => label + ' число: ' + minutes + ' мин').join(', '),
    ) +
    '>' +
    chart
      .map(
        ({ label, minutes }) =>
          '<div class="orb-bar" aria-hidden="true"><span style="height:' +
          Math.max(2, (minutes / max) * 100) +
          '%"></span>' +
          label +
          '</div>',
      )
      .join('') +
    '</div>' +
    '<section class="orb-section"><h2 class="orb-section-title">Сессии</h2>' +
    (entries.length
      ? '<div class="orb-card">' +
        entries
          .map(
            (entry) =>
              '<div class="orb-log">' +
              planet(
                entry.type in types ? { type: entry.type, total: 0 } : { type: 'rock', total: 0 },
              ) +
              '<span><strong>' +
              esc(entry.name) +
              '</strong><small>' +
              fmtShort.format(utc(entry.date)) +
              ' · ' +
              esc(entry.time) +
              '</small></span>' +
              '<time>' +
              entry.minutes +
              ' мин</time></div>',
          )
          .join('') +
        '</div>'
      : '<p class="orb-note">За этот период пока нет сессий.</p>') +
    '</section></section>'
  );
}
