import { clone } from '../../core/primitives.js';
import { UnsupportedRecordError } from '../../core/errors.js';
import { dayKey, freshState, validateState } from '../../domain/model/index.js';
import { ROUTES } from '../../core/navigation.js';

export const RECORD_VERSION = 4;
const DATA_KEYS = Object.keys(freshState());

export function presentationFor(data, saved = {}) {
  const screen = ROUTES.includes(saved.screen) ? saved.screen : data.onboarded ? 'room' : 'welcome';
  return {
    screen: data.session ? 'focus' : ['focus', 'result'].includes(screen) ? 'room' : screen,
    week: saved.week === 'month' ? 'month' : 'week',
    category: ['all', 'light', 'objects'].includes(saved.category) ? saved.category : 'all',
  };
}

/** v3 backups remain readable; v4 changes only the private storage envelope. */
export function decodeRecord(raw, now) {
  const record = JSON.parse(raw);
  if (record.formatVersion != null && record.formatVersion !== RECORD_VERSION)
    throw new UnsupportedRecordError();
  if (record.formatVersion == null && record.version !== 3) throw new UnsupportedRecordError();
  const input = record.formatVersion === RECORD_VERSION ? record.data : record;
  if (input?.version != null && input.version !== 3) throw new UnsupportedRecordError();
  const value = Object.fromEntries(
    DATA_KEYS.filter((k) => k in input).map((k) => [k, clone(input[k])]),
  );
  value.day = dayKey(now, value.zone);
  value.result = null;
  value.habits = value.habits.map((h) => ({ ...h, goal: h.goal ?? h.goalHistory?.[0]?.goal }));
  const data = validateState(value, now);
  return { data, presentation: presentationFor(data, record.presentation ?? record) };
}

export function encodeRecord(data, presentation) {
  const dto = clone(data);
  delete dto.day;
  delete dto.result;
  dto.habits = dto.habits.map(({ today: _today, total: _total, goal: _goal, ...habit }) => habit);
  return JSON.stringify({ formatVersion: RECORD_VERSION, data: dto, presentation });
}
