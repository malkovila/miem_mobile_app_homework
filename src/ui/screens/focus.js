import { createScreenContext } from '../components/context.js';
export function renderFocus(state) {
  const { esc, energyFor, attr, button, progressBar, habits, session, clock } =
    createScreenContext(state);
  const habit = habits().find((h) => h.id === session.habit);
  const paused = session.paused;
  return (
    '<section class="orb-page orb-timer-page orb-running"><span class="orb-session-status ' +
    (paused ? 'is-paused' : '') +
    '"><i></i>' +
    (paused ? 'Сессия на паузе' : 'Сессия идёт') +
    '</span>' +
    clock(session.remaining, true) +
    '<h2>' +
    esc(habit?.name || 'Фокус') +
    '</h2><p class="orb-note">+' +
    energyFor(session.minutes) +
    ' энергии за полную сессию</p>' +
    progressBar('Прогресс сессии', 100 * (1 - session.remaining / (session.minutes * 60))) +
    '<div class="orb-session-controls">' +
    button('', 'stop', { className: 'orb-round', glyph: 'stop', label: 'Завершить досрочно' }) +
    button(paused ? 'Продолжить' : 'Пауза', 'pause', { glyph: paused ? 'play' : 'pause' }) +
    button('', 'sound', {
      className: 'orb-round',
      glyph: state.sound ? 'volume' : 'mute',
      options: attr('aria-pressed', state.sound),
      label: 'Звук станции',
    }) +
    '</div></section>'
  );
}
