import { createScreenContext } from '../components/context.js';
import { STAGES as stages } from '../../domain/model/catalog.js';
import { renderEmpty } from './empty.js';
export function renderRoom(state) {
  const {
    types,
    esc,
    icon,
    active,
    stage,
    done,
    sumMinutes,
    attr,
    button,
    planet,
    installedMarkup,
    habits,
    session,
  } = createScreenContext(state);
  const habit = active();
  if (!habit) return renderEmpty(state);
  const type = types[habit.type],
    phase = stage(habit);
  const today = sumMinutes(state.sessions.filter((entry) => entry.date === state.day));
  const reached = habits().filter(done).length;
  const displayTime =
    today >= 60
      ? Math.floor(today / 60) +
        '<small>ч</small>' +
        (today % 60 ? (today % 60) + '<small>мин</small>' : '')
      : today + '<small>мин</small>';
  return (
    '<section class="orb-page orb-home">' +
    '<div class="orb-hero"><div class="orb-cabin-art"><div class="orb-cabin-window" style="--hue:' +
    type.hue +
    'deg">' +
    (phase >= 2 ? '<span class="orb-cabin-orbit"></span>' : '') +
    (phase >= 3 ? '<span class="orb-cabin-moon"></span>' : '') +
    '</div>' +
    installedMarkup() +
    '</div>' +
    '<button class="orb-world-tag" type="button" data-action="open-habit"' +
    attr('data-id', habit.id) +
    '>' +
    icon('orbit') +
    type.name +
    ' <span>· ' +
    stages[phase] +
    '</span>' +
    icon('next') +
    '</button></div>' +
    '<div class="orb-metrics" aria-label="Прогресс сегодня">' +
    '<button type="button" data-action="go" data-to="history"><span>В фокусе</span><strong>' +
    displayTime +
    '</strong></button>' +
    '<button type="button" data-action="go" data-to="orbits"><span>Цели дня</span><strong>' +
    reached +
    '<small>/ ' +
    habits().length +
    '</small></strong></button>' +
    '<button type="button" data-action="energy"><span>Энергия</span><strong>' +
    state.energy +
    icon('bolt') +
    '</strong></button></div>' +
    '<div class="orb-card orb-quick"><button type="button" class="orb-quick-pick" data-action="choose-habit" aria-label="Выбрать привычку">' +
    planet(habit) +
    '<span><b>' +
    esc(habit.name) +
    '</b><small>' +
    (done(habit)
      ? 'Цель на сегодня выполнена'
      : habit.today + ' из ' + habit.goal + ' мин сегодня') +
    '</small></span></button>' +
    button(session ? 'К сессии' : 'Начать', 'go', {
      className: 'orb-btn orb-small',
      glyph: 'play',
      options: ' data-to="timer"',
    }) +
    '</div>' +
    '<section class="orb-section"><h2 class="orb-section-title">Твоё пространство</h2><div class="orb-shortcuts">' +
    '<button type="button" class="orb-card orb-shortcut cabin" data-action="go" data-to="shop">' +
    icon('chair') +
    '<span><b>Каюта</b><small>Обустройство</small></span></button>' +
    '<button type="button" class="orb-card orb-shortcut history" data-action="go" data-to="history">' +
    icon('chart') +
    '<span><b>Твой ритм</b><small>История фокуса</small></span></button>' +
    '</div></section></section>'
  );
}
