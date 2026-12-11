export const localZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
export function dayKey(time = Date.now(), zone = localZone()) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: zone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    })
      .formatToParts(new Date(time))
      .map((p) => [p.type, p.value]),
  );
  return `${p.year}-${p.month}-${p.day}`;
}
export function offsetDay(key, amount) {
  const d = new Date(`${key}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + amount);
  return d.toISOString().slice(0, 10);
}
export function weekKey(date) {
  return offsetDay(date, -((new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7));
}
export function splitDays(segments, zone) {
  const buckets = new Map();
  for (const { start, end } of segments) {
    let at = start;
    while (at < end) {
      const date = dayKey(at, zone);
      let until = end;
      if (dayKey(end - 1, zone) !== date) {
        let lo = at + 1,
          hi = end;
        while (lo < hi) {
          const mid = Math.floor((lo + hi) / 2);
          if (dayKey(mid, zone) === date) lo = mid + 1;
          else hi = mid;
        }
        until = lo;
      }
      const b = buckets.get(date) || { date, seconds: 0, start: at };
      b.seconds += (until - at) / 1000;
      buckets.set(date, b);
      at = until;
    }
  }
  return [...buckets.values()];
}
