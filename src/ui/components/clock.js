const segments = [
  'abcdef',
  'bc',
  'abdeg',
  'abcdg',
  'bcfg',
  'acdfg',
  'acdefg',
  'abc',
  'abcdefg',
  'abcdfg',
];
export const formatTime = (seconds) =>
  String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
export function digits(seconds) {
  return Array.from(formatTime(seconds), (digit) =>
    digit === ':'
      ? '<span class="orb-clock-colon"><i></i><i></i></span>'
      : '<span class="orb-digit">' +
        Array.from(
          'abcdefg',
          (part) =>
            '<i class="' +
            part +
            (segments[Number(digit)].includes(part) ? ' is-on' : '') +
            '"></i>',
        ).join('') +
        '</span>',
  ).join('');
}
export function clock(seconds, running, icon) {
  return (
    '<div class="orb-clock-scene"><div class="orb-clock"><div class="orb-clock-label"><span>ORBIT / ТАЙМЕР</span>' +
    (icon
      ? icon('orbit')
      : '<svg class="orb-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><ellipse cx="12" cy="12" rx="10" ry="5" transform="rotate(-32 12 12)"/></svg>') +
    '</div><div class="orb-clock-face"><div class="orb-clock-digits" aria-hidden="true">' +
    digits(seconds) +
    '</div>' +
    '<span class="orb-clock-readable orb-sr"' +
    (running ? ' role="timer"' : '') +
    '>' +
    formatTime(seconds) +
    '</span></div>' +
    '<div class="orb-clock-foot" aria-hidden="true"><span></span><span></span></div></div></div>'
  );
}
