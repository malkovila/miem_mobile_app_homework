import { TYPES as types, ITEMS as items } from '../../domain/model/catalog.js';
import { clone } from '../../core/primitives.js';
import { html, createScreenContext } from '../components/context.js';
import { digits, formatTime } from '../components/clock.js';
import { screens } from '../screens/index.js';
import { TABS as tabs, ROUTE_TITLES as titles } from '../routes.js';
export function mountView(viewModel) {
  const root = document.getElementById('orbit-prototype'),
    device = root.querySelector('.orb-device'),
    screen = root.querySelector('.orb-screen'),
    header = root.querySelector('.orb-header'),
    nav = root.querySelector('.orb-nav'),
    overlay = root.querySelector('.orb-overlay'),
    toastBox = root.querySelector('.orb-toast');
  let state = viewModel.state,
    result = state.result,
    draft = null,
    backTo = state.backTo,
    restoreFocus = null,
    toastTimeout = null,
    finishing = false,
    pendingImport = false,
    context = createScreenContext(state);
  const native = state.capabilities.notifications;
  const { esc, icon, planet, attr, button, actionRow } = html;
  const active = () => context.active(),
    habits = () => context.habits();
  const cleanups = [];
  const on = (target, name, handler) => {
    target.addEventListener(name, handler);
    cleanups.push(() => target.removeEventListener(name, handler));
  };
  function sheet(title, content) {
    if (overlay.hidden) restoreFocus = document.activeElement;
    overlay.innerHTML =
      '<section class="orb-sheet" role="dialog" aria-modal="true" aria-labelledby="orb-sheet-title">' +
      '<div class="orb-sheet-head"><h2 id="orb-sheet-title">' +
      title +
      '</h2>' +
      button('', 'close-sheet', { className: 'orb-icon-btn', glyph: 'close', label: 'Закрыть' }) +
      '</div>' +
      content +
      '</section>';
    overlay.hidden = false;
    screen.inert = header.inert = nav.inert = true;
    overlay.querySelector('input,button').focus({ preventScroll: true });
  }
  function closeSheet(restore = true) {
    overlay.hidden = true;
    overlay.innerHTML = '';
    screen.inert = header.inert = nav.inert = false;
    if (restore && restoreFocus?.isConnected) restoreFocus.focus({ preventScroll: true });
    restoreFocus = null;
  }
  function chooseHabit() {
    sheet(
      'Выбрать привычку',
      habits()
        .map(
          (h) =>
            '<button type="button" class="orb-choice" data-action="pick-habit"' +
            attr('data-id', h.id) +
            '>' +
            planet(h) +
            '<span><b>' +
            esc(h.name) +
            '</b><small>' +
            h.today +
            ' / ' +
            h.goal +
            ' мин</small></span>' +
            icon(h.id === active()?.id ? 'check' : 'next') +
            '</button>',
        )
        .join('') +
        button('Новая орбита', 'create-habit', { className: 'orb-text-btn', glyph: 'plus' }),
    );
  }
  function toast(message) {
    toastBox.textContent = message;
    toastBox.classList.add('is-shown');
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => toastBox.classList.remove('is-shown'), 3500);
  }
  function render(resetScroll = false) {
    result = state.result;
    const page = state.screen,
      chromeHidden = ['result', 'welcome'].includes(page),
      base = ['room', 'orbits', 'timer', 'focus', 'empty'].includes(page);
    const primaryTab =
      page === 'habit'
        ? 'orbits'
        : page === 'focus'
          ? 'timer'
          : tabs.some((t) => t.id === page)
            ? page
            : 'room';
    const scroll = screen.scrollTop,
      carousel = screen.querySelector('.orb-carousel')?.scrollLeft || 0;
    device.classList.toggle('orb-reduced', state.reduced);
    device.dataset.screen = page;
    header.hidden = nav.hidden = chromeHidden;
    if (!chromeHidden) {
      const title =
        page === 'room'
          ? '<div class="orb-brand"><span class="orb-brand-mark">' +
            icon('orbit') +
            '</span><h1>Orbit</h1></div>'
          : '<h1' + (base ? '' : ' class="orb-detail-title"') + '>' + titles[page] + '</h1>';
      header.innerHTML =
        '<div class="orb-header-start">' +
        (base
          ? ''
          : button('', 'go', {
              className: 'orb-icon-btn orb-back',
              glyph: 'back',
              label: 'Назад',
              options: attr('data-to', backTo),
            })) +
        title +
        '</div><div class="orb-header-actions">' +
        (page === 'room'
          ? button('', 'go', {
              className: 'orb-icon-btn',
              glyph: 'user',
              label: 'Профиль',
              options: ' data-to="settings"',
            })
          : page === 'orbits'
            ? button('', 'create-habit', {
                className: 'orb-icon-btn orb-add',
                glyph: 'plus',
                label: 'Добавить привычку',
              })
            : '') +
        '</div>';
      nav.innerHTML = tabs
        .map(({ id, label, icon: glyph }) =>
          button(label, 'go', {
            className: 'orb-tab',
            glyph,
            options: attr('data-to', id) + (id === primaryTab ? ' aria-current="page"' : ''),
          }),
        )
        .join('');
    }
    screen.innerHTML = (screens[page] || screens.room)(state);
    screen.scrollTop = resetScroll ? 0 : scroll;
    if (!resetScroll && carousel) screen.querySelector('.orb-carousel')?.scrollTo(carousel, 0);
    device.classList.toggle('is-scrolled', screen.scrollTop > 18);
  }
  async function go(to) {
    closeSheet(false);
    await viewModel.navigate(to);
    render(true);
  }
  function habitForm(edit = false) {
    const h = active();
    if (edit && !h) return;
    draft = edit ? clone(h) : { name: '', type: 'rock', goal: 25 };
    if (edit) draft.goal = h.goalHistory[h.goalHistory.length - 1].goal;
    sheet(
      edit ? 'Редактировать привычку' : 'Новая орбита',
      '<label class="orb-field" for="orb-habit-name">Название привычки</label><input class="orb-input" id="orb-habit-name" maxlength="80" autocomplete="off"' +
        attr('value', draft.name) +
        ' placeholder="Например, читать каждый день"><p class="orb-error" role="alert" hidden></p>' +
        '<span class="orb-field">Дневная цель</span><div class="orb-choices" aria-label="Дневная цель">' +
        [15, 25, 50]
          .map((n) =>
            button(n + ' мин', 'goal', {
              className: 'orb-choice-btn',
              options: attr('data-value', n) + attr('aria-pressed', draft.goal === n),
            }),
          )
          .join('') +
        '</div>' +
        '<span class="orb-field">Планета</span><div class="orb-choices" aria-label="Тип планеты">' +
        Object.entries(types)
          .map(([id, t]) =>
            button(planet({ type: id, total: 0 }) + t.caption, 'planet-type', {
              className: 'orb-choice-btn',
              options: attr('data-id', id) + attr('aria-pressed', draft.type === id),
            }),
          )
          .join('') +
        '</div>' +
        (edit
          ? '<p class="orb-inline-note">Если сегодня уже были сессии, новая цель начнёт действовать завтра.</p>'
          : '') +
        button(edit ? 'Сохранить' : 'Создать орбиту', 'save-habit') +
        (edit
          ? button('Напоминание', 'reminder', {
              className: 'orb-text-btn',
              glyph: 'clock',
              options: attr('data-id', h.id),
            }) +
            button('В архив', 'archive-prompt', {
              className: 'orb-text-btn',
              options: attr('data-id', h.id),
            })
          : ''),
    );
    overlay.querySelector('#orb-habit-name').focus({ preventScroll: true });
  }
  async function saveHabit() {
    const input = overlay.querySelector('#orb-habit-name');
    if (!input) return;
    draft.name = input.value.trim();
    if (!draft.name) {
      const error = overlay.querySelector('.orb-error');
      error.hidden = false;
      error.textContent = 'Введите название привычки.';
      input.setAttribute('aria-invalid', 'true');
      input.focus();
      return;
    }
    const editing = !!draft.id;
    await viewModel.saveHabit(draft);
    closeSheet();
    render();
    toast(editing ? 'Привычка обновлена' : 'Орбита создана');
  }
  function selectDuration() {
    sheet(
      'Длительность',
      '<div class="orb-choices">' +
        [5, 15, 25, 30, 50, 90]
          .map((n) =>
            button(n + ' мин', 'pick-duration', {
              className: 'orb-choice-btn',
              options: attr('data-value', n) + attr('aria-pressed', state.duration === n),
            }),
          )
          .join('') +
        '</div>',
    );
  }
  async function setDuration(value) {
    await viewModel.setDuration(value);
    closeSheet();
  }
  function showEnergy() {
    sheet(
      'Энергия',
      '<p class="orb-history-total">' +
        state.energy +
        '</p><p class="orb-note">Минута в фокусе даёт 2 энергии. Дневная цель — ещё 20. Открытия и экспедиции приносят дополнительные награды.</p><div class="orb-sheet-actions">' +
        button('Открыть каюту', 'go', { glyph: 'chair', options: ' data-to="shop"' }) +
        button('Звёздный атлас', 'go', {
          className: 'orb-secondary',
          options: ' data-to="atlas"',
        }) +
        '</div>',
    );
  }
  function showItem(id) {
    const i = items.find((i) => i.id === id);
    if (!i) return;
    const owned = state.owned.includes(id),
      installed = state.installed.includes(id),
      missing = (i.price || 0) - state.energy,
      locked = !!i.unlock && !owned;
    const label = installed
      ? 'Убрать из каюты'
      : owned
        ? 'Установить'
        : locked
          ? 'Открывается за достижение'
          : missing > 0
            ? 'Не хватает ' + missing + ' энергии'
            : 'Купить за ' + i.price;
    sheet(
      i.name,
      '<div class="orb-item-art large"><span class="' +
        i.art +
        '" aria-hidden="true"></span></div><p class="orb-note">' +
        i.description +
        '</p><div class="orb-sheet-actions">' +
        button(label, installed ? 'uninstall' : owned ? 'install' : 'buy', {
          glyph: installed ? 'minus' : locked || (missing > 0 && !owned) ? 'lock' : 'plus',
          options: attr('data-id', id),
          disabled: locked || (!owned && missing > 0),
        }) +
        (locked
          ? button('К своим открытиям', 'go', {
              className: 'orb-secondary',
              options: ' data-to="atlas"',
            })
          : '') +
        '</div>',
    );
  }
  async function changeItem(action, id) {
    await viewModel.changeItem(action, id);
    if (action === 'buy') showItem(id);
    else {
      closeSheet();
      toast(action === 'install' ? 'Предмет установлен' : 'Предмет убран из каюты');
    }
  }
  async function start() {
    await viewModel.start();
  }
  async function finish(mode = 'partial') {
    if (finishing || !state.session) return;
    finishing = true;
    try {
      const result = await viewModel.finish(mode);
      closeSheet(false);
      if (!result) toast('Сессия остановлена. Возвращайся, когда будет время.');
    } finally {
      finishing = false;
    }
  }
  function stopPrompt() {
    sheet(
      'Завершить досрочно?',
      '<p class="orb-note">Засчитаются полные минуты, которые ты уже провёл в фокусе. Планета растёт за накопленное время.</p><div class="orb-sheet-actions">' +
        button('Продолжить сессию', 'close-sheet') +
        button('Завершить', 'finish-partial', { className: 'orb-secondary' }) +
        '</div>',
    );
  }
  function resultRewards() {
    if (!result) return;
    sheet(
      'Награды твоего времени',
      '<p class="orb-note">За фокус · +' +
        result.energy +
        ' энергии</p><div class="orb-reward-list">' +
        result.bonuses
          .map((b) =>
            actionRow(
              'go',
              b.item ? 'star' : 'bolt',
              b.label,
              '+' + b.energy + ' энергии' + (b.item ? ' · новый артефакт' : ''),
              ' data-to="atlas"',
            ),
          )
          .join('') +
        '</div>' +
        button('К своим открытиям', 'go', { options: ' data-to="atlas"' }),
    );
  }
  function reminderForm(id) {
    const h = state.habits.find((h) => h.id === id);
    if (!h) return;
    draft = clone(h);
    sheet(
      'Время для привычки',
      '<p class="orb-note">' +
        esc(h.name) +
        '</p><label class="orb-setting"><span>Напоминать</span><input id="reminder-enabled" type="checkbox"' +
        (h.reminder.enabled ? ' checked' : '') +
        '></label>' +
        '<label class="orb-setting"><span>Время</span><input id="reminder-time" type="time" class="orb-input orb-time-input" value="' +
        h.reminder.time +
        '"></label>' +
        '<div class="orb-choices orb-day-choices">' +
        ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
          .map((day, i) =>
            button(day, 'reminder-day', {
              className: 'orb-choice-btn',
              options:
                attr('data-value', i + 1) +
                attr('aria-pressed', draft.reminder.days.includes(i + 1)),
            }),
          )
          .join('') +
        '</div>' +
        (!native
          ? '<p class="orb-inline-note">Системные напоминания доступны в установленном приложении Android и iOS.</p>'
          : '') +
        button('Сохранить', 'save-reminder', { options: attr('data-id', id) }),
    );
  }
  async function saveReminder(id) {
    const enabled = overlay.querySelector('#reminder-enabled').checked,
      time = overlay.querySelector('#reminder-time').value;
    await viewModel.saveReminder(id, { enabled, time, days: draft.reminder.days });
    closeSheet();
    toast('Напоминание сохранено');
  }
  async function back() {
    if (!overlay.hidden) {
      closeSheet();
      return;
    }
    await viewModel.back();
  }
  const fileInput = document.getElementById('backup-file');
  on(fileInput, 'change', async () => {
    try {
      const file = fileInput.files[0];
      if (!file) return;
      if (state.session) throw new Error('Сначала заверши текущую сессию.');
      if (file.size > 20 * 1024 * 1024) throw new Error('Размер копии превышает 20 МБ.');
      pendingImport = viewModel.previewBackup(await file.text());
      sheet(
        'Восстановить космос?',
        '<p class="orb-note">В копии ' +
          pendingImport.habits +
          ' привычек и ' +
          pendingImport.sessions +
          ' записей. Текущий прогресс будет заменён. Сохрани его копию перед восстановлением.</p><div class="orb-sheet-actions">' +
          button('Сохранить текущий космос', 'export', { className: 'orb-secondary' }) +
          button('Восстановить из копии', 'confirm-import') +
          '</div>',
      );
    } catch (error) {
      toast(error.message);
    } finally {
      fileInput.value = '';
    }
  });
  on(root, 'click', async (event) => {
    const control = event.target.closest('button[data-action]');
    if (!control || control.disabled) return;
    const { action, id, to, value, delta } = control.dataset;
    try {
      switch (action) {
        case 'go':
          await go(to);
          break;
        case 'create-habit':
          habitForm();
          break;
        case 'edit-habit':
          habitForm(true);
          break;
        case 'save-habit':
          await saveHabit();
          break;
        case 'goal':
        case 'planet-type':
          if (action === 'goal') draft.goal = Number(value);
          else draft.type = id;
          for (const b of control.parentElement.querySelectorAll('button'))
            b.setAttribute('aria-pressed', String(b === control));
          break;
        case 'choose-habit':
          chooseHabit();
          break;
        case 'pick-habit':
          await viewModel.selectHabit(id);
          closeSheet();
          break;
        case 'open-habit':
          await viewModel.selectHabit(id, true);
          closeSheet();
          render(true);
          break;
        case 'scroll-cards': {
          const row = screen.querySelector('.orb-carousel');
          row.scrollTo({
            left:
              row.scrollLeft + row.clientWidth >= row.scrollWidth - 8
                ? 0
                : row.scrollLeft + row.clientWidth * 0.55,
            behavior:
              state.reduced || matchMedia('(prefers-reduced-motion: reduce)').matches
                ? 'auto'
                : 'smooth',
          });
          break;
        }
        case 'duration-picker':
          selectDuration();
          break;
        case 'adjust':
          await setDuration(state.duration + Number(delta));
          break;
        case 'preset':
        case 'pick-duration':
          await setDuration(Number(value));
          break;
        case 'start':
          await start();
          break;
        case 'pause':
          await viewModel.pause();
          break;
        case 'stop':
          stopPrompt();
          break;
        case 'finish-partial':
          await finish();
          break;
        case 'sound':
          await viewModel.toggleSound();
          break;
        case 'energy':
          showEnergy();
          break;
        case 'close-sheet':
          closeSheet();
          break;
        case 'period':
          await viewModel.setFilter('week', id);
          break;
        case 'category':
          await viewModel.setFilter('category', id);
          break;
        case 'item':
          showItem(id);
          break;
        case 'buy':
        case 'install':
        case 'uninstall':
          await changeItem(action, id);
          break;
        case 'result-rewards':
          resultRewards();
          break;
        case 'reminder':
          reminderForm(id);
          break;
        case 'reminder-day': {
          const n = Number(value);
          draft.reminder.days = draft.reminder.days.includes(n)
            ? draft.reminder.days.filter((d) => d !== n)
            : [...draft.reminder.days, n];
          control.setAttribute('aria-pressed', String(draft.reminder.days.includes(n)));
          break;
        }
        case 'save-reminder':
          await saveReminder(id);
          break;
        case 'archive-prompt':
          sheet(
            'Отправить в архив?',
            '<p class="orb-note">Планета, история и награды сохранятся. Привычку можно вернуть в профиле.</p><div class="orb-sheet-actions">' +
              button('Оставить на орбите', 'close-sheet') +
              button('В архив', 'archive-habit', {
                className: 'orb-secondary',
                options: attr('data-id', id),
              }) +
              '</div>',
          );
          break;
        case 'archive-habit':
          await viewModel.archiveHabit(id);
          closeSheet();
          break;
        case 'restore-habit':
          await viewModel.archiveHabit(id, false);
          toast('Орбита вернулась');
          break;
        case 'export':
          await viewModel.exportBackup();
          break;
        case 'import':
          if (state.session) throw new Error('Сначала заверши текущую сессию.');
          fileInput.click();
          break;
        case 'confirm-import':
          if (pendingImport) {
            if (state.session) throw new Error('Сначала заверши сессию.');
            await viewModel.importBackup();
            pendingImport = false;
            closeSheet();
            toast('Твой космос восстановлен');
          }
          break;
        case 'about':
          sheet(
            'Orbit',
            '<p class="orb-note">Личное пространство для привычек и фокуса. Привычки растят планеты, твоё время обустраивает каюту.<br><br>Все данные хранятся на твоём устройстве. Сохраняй резервную копию для переноса и восстановления.<br><br>Версия 1.0.0</p>',
          );
          break;
      }
    } catch (error) {
      toast(error.message || 'Не удалось сохранить действие. Попробуй ещё раз.');
    }
  });
  on(root, 'change', async (event) => {
    const key = event.target.dataset.setting;
    if (!['sound', 'reduced', 'haptics'].includes(key)) return;
    try {
      const checked = event.target.checked;
      await viewModel.setSetting(key, checked);
    } catch (error) {
      render();
      toast(error.message);
    }
  });
  on(overlay, 'click', (event) => {
    if (event.target === overlay) closeSheet();
  });
  on(root, 'keydown', (event) => {
    if (overlay.hidden) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      closeSheet();
    } else if (event.key === 'Enter' && event.target.id === 'orb-habit-name') {
      event.preventDefault();
      saveHabit().catch((e) => toast(e.message));
    } else if (event.key === 'Tab') {
      const targets = [...overlay.querySelectorAll('button:not(:disabled),input')],
        first = targets[0],
        last = targets[targets.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }
  });
  on(screen, 'scroll', () => device.classList.toggle('is-scrolled', screen.scrollTop > 18), {
    passive: true,
  });

  function updateTimer() {
    const current = state.session;
    if (!current) return;
    const output = screen.querySelector('.orb-clock-digits');
    if (!output) return;
    output.innerHTML = digits(current.remaining);
    screen.querySelector('.orb-clock-readable').textContent = formatTime(current.remaining);
    const bar = screen.querySelector('.orb-progress'),
      percent = Math.round(100 * (1 - current.remaining / (current.minutes * 60)));
    bar.setAttribute('aria-valuenow', percent);
    bar.firstElementChild.style.width = percent + '%';
  }
  let lastNotice = 0;
  const unsubscribe = viewModel.subscribe((next, { kind }) => {
    const before = state;
    state = next;
    context = createScreenContext(state);
    result = state.result;
    if (before.screen !== next.screen) closeSheet(false);
    if (kind === 'tick' && before.day === next.day) updateTimer();
    else render();
    if (next.notice?.id && next.notice.id !== lastNotice) {
      lastNotice = next.notice.id;
      toast(next.notice.message);
    }
  });
  render(true);
  return {
    back,
    dispose() {
      unsubscribe();
      clearTimeout(toastTimeout);
      for (const cleanup of cleanups) cleanup();
    },
  };
}
